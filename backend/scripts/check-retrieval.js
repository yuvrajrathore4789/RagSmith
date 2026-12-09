import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Document from '../src/models/document.model.js';
import { retrieveContext } from '../src/services/retrieval/retrieval.service.js';

const [, , query, documentId] = process.argv;
if (!query || !documentId) {
  console.error('Usage: node scripts/check-retrieval.js "your question" <documentId>');
  process.exit(1);
}

await connectDB();
const doc = await Document.findById(documentId);
if (!doc) throw new Error('Document not found');

const { chunks, stats } = await retrieveContext({ userId: doc.userId, documentIds: [doc._id], query, topK: 5 });

console.log('\nSTATS', stats);
chunks.forEach((c, i) => {
  const v = c.sources.vector ? `#${c.sources.vector.rank}` : '-';
  const k = c.sources.keyword ? `#${c.sources.keyword.rank}` : '-';
  console.log(`\n${i + 1}. rrf=${c.rrfScore.toFixed(4)} page=${c.page} | vector rank ${v} | keyword rank ${k}`);
  console.log(`   ${c.text.slice(0, 160).replace(/\s+/g, ' ')}...`);
});

await mongoose.disconnect();