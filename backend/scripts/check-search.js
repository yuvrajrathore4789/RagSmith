import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Document from '../src/models/document.model.js';
import { embedQuery } from '../src/services/llm/embedding.service.js';
import { vectorSearch, keywordSearch } from '../src/services/retrieval/vectorStore.service.js';

const [, , query, documentId] = process.argv;
if (!query || !documentId) {
  console.error('Usage: node scripts/check-search.js "your question" <documentId>');
  process.exit(1);
}

const show = (title, rows) => {
  console.log(`\n=== ${title} ===`);
  if (rows.length === 0) console.log('(no results)');
  rows.slice(0, 3).forEach((r, i) => {
    console.log(`${i + 1}. score=${r.score.toFixed(3)} page=${r.page}`);
    console.log(`   ${r.text.slice(0, 200).replace(/\s+/g, ' ')}...`);
  });
};

await connectDB();
const doc = await Document.findById(documentId);
if (!doc) throw new Error('Document not found');

const queryEmbedding = await embedQuery(query);
show('VECTOR (semantic)', await vectorSearch({ userId: doc.userId, documentIds: [doc._id], queryEmbedding, limit: 5 }));
show('KEYWORD (BM25)', await keywordSearch({ userId: doc.userId, documentIds: [doc._id], query, limit: 5 }));

await mongoose.disconnect();