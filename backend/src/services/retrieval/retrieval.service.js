import { embedQuery } from '../llm/embedding.service.js';
import { vectorSearch, keywordSearch } from './vectorStore.service.js';
import { reciprocalRankFusion } from './fusion.js';
import { env } from '../../config/env.js';

const CANDIDATES_PER_SOURCE = 20;
const FUSED_LIMIT = 15; // candidates passed to the reranker in Phase 4

export async function retrieveContext({ userId, query, documentIds, topK = 5 }) {
  const text = String(query || '').trim();
  if (!text) throw Object.assign(new Error('Query is empty'), { status: 400 });

  const started = Date.now();
  const queryEmbedding = await embedQuery(text);

  // Run both searches in parallel. If one engine fails, keep going with the other.
  const [v, k] = await Promise.allSettled([
    vectorSearch({ userId, documentIds, queryEmbedding, limit: CANDIDATES_PER_SOURCE }),
    keywordSearch({ userId, documentIds, query: text, limit: CANDIDATES_PER_SOURCE }),
  ]);
  if (v.status === 'rejected' && k.status === 'rejected') throw v.reason;
  if (v.status === 'rejected') console.warn('[retrieval] vector search failed:', v.reason.message);
  if (k.status === 'rejected') console.warn('[retrieval] keyword search failed:', k.reason.message);

  const vector = v.status === 'fulfilled' ? v.value : [];
  const keyword = k.status === 'fulfilled' ? k.value : [];

  const candidates = reciprocalRankFusion({ vector, keyword }).slice(0, FUSED_LIMIT);
  const topVectorScore = vector[0]?.score ?? 0;

  return {
    chunks: candidates.slice(0, topK),
    candidates,
    stats: {
      vectorHits: vector.length,
      keywordHits: keyword.length,
      topVectorScore,
      weakEvidence: topVectorScore < env.minVectorScore,
      latencyMs: Date.now() - started,
    },
  };
}