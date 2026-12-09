import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Chunk from '../src/models/chunk.model.js';

const [, , documentId, countArg, skipArg] = process.argv;
if (!documentId) {
  console.error('Usage: node scripts/show-chunks.js <documentId> [count] [skip]');
  process.exit(1);
}
const count = Number(countArg) || 5;
const skip = Number(skipArg) || 0;

await connectDB();

const total = await Chunk.countDocuments({ documentId });
const pages = await Chunk.distinct('page', { documentId });
console.log(`\nTotal chunks: ${total} | distinct pages covered: ${pages.length}`);

const chunks = await Chunk.find({ documentId })
  .sort({ chunkIndex: 1 })
  .skip(skip)
  .limit(count)
  .select('+embedding');

for (const c of chunks) {
  console.log(`\n--- chunk ${c.chunkIndex} | page ${c.page} | ${c.text.length} chars | embedding dims ${c.embedding.length}`);
  console.log(c.text.slice(0, 300));
}

await mongoose.disconnect();