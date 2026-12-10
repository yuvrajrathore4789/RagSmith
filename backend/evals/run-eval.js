import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import Document from '../src/models/document.model.js';
import Chunk from '../src/models/chunk.model.js';
import { runRagGraph } from '../src/services/graph/graph.js';
import { summarizeUsage } from '../src/services/observability/cost.js';
import { judgeAnswer } from './judge.js';
import { scoreItem, summarize } from './metrics.js';
import { arg, flag } from './args.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const resultsDir = path.join(here, 'results');
const smoke = flag('smoke');
const mode = smoke ? 'smoke' : 'full';
const docId = arg('doc') ?? process.env.EVAL_DOCUMENT_ID;
const pauseMs = Number(arg('pause', process.env.EVAL_PAUSE_MS ?? 1500));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!docId) {
  console.error('Usage: node evals/run-eval.js --doc <documentId> [--smoke]');
  process.exit(1);
}

await connectDB();
const doc = await Document.findById(docId);
if (!doc || doc.status !== 'ready') throw new Error('Document not found or not ready');

const golden = JSON.parse(fs.readFileSync(path.join(here, 'golden', 'golden.json'), 'utf8'));
const items = smoke ? golden.items.filter((i) => i.smoke) : golden.items;
console.log(`Running ${mode} eval: ${items.length} questions on "${doc.originalName}" (web search off)\n`);

const scored = [];
for (const [index, item] of items.entries()) {
  const started = Date.now();
  try {
    const result = await runRagGraph({
      userId: doc.userId,
      question: item.question,
      documentIds: [doc._id],
      useWeb: false, // repeatable scores, no web quota used
      history: [],
    });
    result.totals = summarizeUsage(result.usage);

    let judge = null;
    if (item.type === 'answerable' && !result.abstained) {
      const used = (result.retrievedChunks ?? []).filter((c) => c.usedInAnswer && c.chunkId);
      const rows = await Chunk.find({ _id: { $in: used.map((c) => c.chunkId) } }).select('text');
      try {
        judge = await judgeAnswer({
          question: item.question,
          sources: rows.map((r) => r.text),
          answer: result.answer,
          reference: item.referenceAnswer,
        });
      } catch (err) {
        console.warn(`  judge failed for ${item.id}: ${err.message}`);
      }
    }
    const s = scoreItem(item, result, judge);
    scored.push(s);
    console.log(`[${index + 1}/${items.length}] ${s.passed ? 'PASS' : 'FAIL'} ${item.id} (${item.type}) ${s.latencyMs}ms`);
  } catch (err) {
    console.warn(`[${index + 1}/${items.length}] ERROR ${item.id}: ${err.message}`);
    scored.push({
      id: item.id, type: item.type, question: item.question, error: err.message,
      abstained: false, answered: false, retrievalHit: false, retrievalRank: null,
      passed: false, latencyMs: Date.now() - started, totalTokens: 0, costUsd: 0,
    });
  }
  await sleep(pauseMs);
}

const summary = summarize(scored);
const report = {
  runAt: new Date().toISOString(),
  mode,
  document: { name: doc.originalName, pageCount: doc.pageCount, chunkCount: doc.chunkCount },
  config: {
    strongModel: env.groqModelStrong,
    fastModel: env.groqModelFast,
    minRerankScore: env.minRerankScore,
    useWeb: false,
    judgeTier: process.env.EVAL_JUDGE_TIER === 'strong' ? 'strong' : 'fast',
  },
  summary,
  items: scored,
};

fs.mkdirSync(resultsDir, { recursive: true });
fs.writeFileSync(path.join(resultsDir, `latest-${mode}.json`), JSON.stringify(report, null, 2));
if (!smoke) {
  const historyFile = path.join(resultsDir, 'history.json');
  const history = fs.existsSync(historyFile) ? JSON.parse(fs.readFileSync(historyFile, 'utf8')) : [];
  history.push({ runAt: report.runAt, ...summary });
  fs.writeFileSync(historyFile, JSON.stringify(history, null, 2));
}

console.log('\n===== SUMMARY =====');
console.table(Object.fromEntries(Object.entries(summary).filter(([k]) => k !== 'counts')));
console.log(summary.counts);
const failures = scored.filter((s) => !s.passed);
if (failures.length) {
  console.log('\nFailed items:');
  for (const f of failures) console.log(`- ${f.id} (${f.type}): ${f.question} -> ${f.abstained ? `abstained (${f.abstainReason})` : (f.error ?? 'answered')}`);
}

await mongoose.disconnect();
try {
  // make sure LangSmith traces are sent before the script exits
  const { awaitAllCallbacks } = await import('@langchain/core/callbacks/promises');
  await awaitAllCallbacks();
} catch {
  // tracing is optional
}