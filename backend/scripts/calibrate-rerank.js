// Prints the best cross-encoder score per golden question, to choose MIN_CE_SCORE.
import fs from 'fs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Document from '../src/models/document.model.js';
import { retrieveContext } from '../src/services/retrieval/retrieval.service.js';
import { rerank } from '../src/services/retrieval/rerank.service.js';
import { loadCrossEncoder } from '../src/services/retrieval/crossEncoder.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await loadCrossEncoder(); // first run downloads the model
await connectDB();
const doc = await Document.findById(process.env.EVAL_DOCUMENT_ID);
if (!doc) throw new Error('Set EVAL_DOCUMENT_ID to a ready document');

const { items } = JSON.parse(fs.readFileSync(new URL('../evals/golden/golden.json', import.meta.url), 'utf8'));
const rows = [];
for (const item of items.filter((i) => ['answerable', 'unanswerable'].includes(i.type))) {
  const { candidates } = await retrieveContext({ userId: doc.userId, query: item.question, documentIds: [doc._id] });
  const { chunks, method } = await rerank({ query: item.question, candidates });
  rows.push({ id: item.id, type: item.type, method, topScore: Number(chunks[0]?.rerankScore?.toFixed(2)) });
  await sleep(1000); // stay inside the embedding rate limit
}
console.table(rows);
await mongoose.disconnect();