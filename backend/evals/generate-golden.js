import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Document from '../src/models/document.model.js';
import Chunk from '../src/models/chunk.model.js';
import { generate } from '../src/services/llm/llm.service.js';
import { parseJsonLoose } from '../src/utils/json.js';
import { arg } from './args.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const docId = arg('doc') ?? process.env.EVAL_DOCUMENT_ID;
const count = Number(arg('count', 18));
if (!docId) {
  console.error('Usage: node evals/generate-golden.js --doc <documentId> [--count 18]');
  process.exit(1);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SYSTEM = `You write exam questions for a document question-answering test.
Given a passage, write ONE question that is fully answerable from the passage alone, plus a short reference answer (1-2 sentences) taken from the passage.
Rules: the question must make sense on its own (never say "the passage", "the text" or "this section"); it must be specific enough that mainly this passage answers it; do not ask about page numbers, figures or code listings.
Return ONLY JSON: {"question":"...","reference_answer":"..."}`;

await connectDB();
const doc = await Document.findById(docId);
if (!doc || doc.status !== 'ready') throw new Error('Document not found or not ready');

const chunks = await Chunk.find({ documentId: doc._id }).sort({ chunkIndex: 1 }).select('chunkIndex page text');
const prose = chunks.filter((c) => {
  const letters = (c.text.match(/[A-Za-z ]/g) ?? []).length;
  const codey = (c.text.match(/[{};=<>]/g) ?? []).length;
  return c.page && c.text.length >= 500 && letters / c.text.length > 0.8 && codey < 6;
});
const n = Math.min(count, prose.length);
if (n < count) console.warn(`Only ${prose.length} suitable chunks, generating ${n} questions`);
const picked = Array.from({ length: n }, (_, i) => prose[Math.floor((i * prose.length) / n)]);

const items = [];
for (const chunk of picked) {
  try {
    const res = await generate({
      tier: 'strong',
      json: true,
      temperature: 0.3,
      maxTokens: 400,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: `Passage:\n${chunk.text.slice(0, 1500)}` },
      ],
    });
    const parsed = parseJsonLoose(res.text);
    if (!parsed?.question || !parsed?.reference_answer) throw new Error('unusable output');
    items.push({
      id: `a${String(items.length + 1).padStart(2, '0')}`,
      type: 'answerable',
      question: parsed.question.trim(),
      referenceAnswer: parsed.reference_answer.trim(),
      goldPages: [chunk.page],
      sourceChunkIndex: chunk.chunkIndex,
      smoke: items.length < 4,
    });
    console.log(`generated ${items.length}/${n}: ${parsed.question.trim()}`);
  } catch (err) {
    console.warn(`chunk ${chunk.chunkIndex} skipped: ${err.message}`);
  }
  await sleep(1500);
}

const extra = JSON.parse(fs.readFileSync(path.join(here, 'golden', 'extra.json'), 'utf8'));
const out = {
  generatedAt: new Date().toISOString(),
  document: { name: doc.originalName, pageCount: doc.pageCount },
  items: [...items, ...extra],
};
fs.writeFileSync(path.join(here, 'golden', 'golden.json'), JSON.stringify(out, null, 2));
console.log(`\nWrote ${out.items.length} questions to evals/golden/golden.json`);
await mongoose.disconnect();