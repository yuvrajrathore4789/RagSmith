import mongoose from 'mongoose';
import Chunk from '../../models/chunk.model.js';

const VECTOR_INDEX = 'chunk_vector_index';
const TEXT_INDEX = 'chunk_text_index';

const toId = (id) => new mongoose.Types.ObjectId(String(id));

// userId is always required: this is where per-user isolation is enforced for search.
export async function vectorSearch({ userId, documentIds, queryEmbedding, limit = 20 }) {
  const clauses = [{ userId: { $eq: toId(userId) } }];
  if (documentIds?.length) clauses.push({ documentId: { $in: documentIds.map(toId) } });

  return Chunk.aggregate([
    {
      $vectorSearch: {
        index: VECTOR_INDEX,
        path: 'embedding',
        queryVector: queryEmbedding,
        numCandidates: Math.max(limit * 10, 100),
        limit,
        filter: clauses.length === 1 ? clauses[0] : { $and: clauses },
      },
    },
    {
      $project: {
        text: 1, page: 1, docName: 1, documentId: 1, chunkIndex: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ]);
}

export async function keywordSearch({ userId, documentIds, query, limit = 20 }) {
  const filter = [{ equals: { path: 'userId', value: toId(userId) } }];
  if (documentIds?.length) filter.push({ in: { path: 'documentId', value: documentIds.map(toId) } });

  return Chunk.aggregate([
    { $search: { index: TEXT_INDEX, compound: { must: [{ text: { query, path: 'text' } }], filter } } },
    { $limit: limit },
    {
      $project: {
        text: 1, page: 1, docName: 1, documentId: 1, chunkIndex: 1,
        score: { $meta: 'searchScore' },
      },
    },
  ]);
}