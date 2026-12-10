/*import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { withRetry } from '../../utils/retry.js';

const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

export const EMBEDDING_MODEL = 'gemini-embedding-001';
export const EMBEDDING_DIMS = 768; // must match numDimensions in the Atlas vector index

export async function embedTexts(texts, taskType = 'RETRIEVAL_DOCUMENT') {
  const res = await withRetry(
    () =>
      ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: texts,
        config: { taskType, outputDimensionality: EMBEDDING_DIMS },
      }),
    { label: 'gemini-embed', retries: 8 }
  );
  const vectors = (res.embeddings || []).map((e) => e.values);
  if (vectors.length !== texts.length) {
    throw new Error(`Embedding count mismatch: sent ${texts.length}, got ${vectors.length}`);
  }
  return vectors;
}

export async function embedQuery(text) {
  const [vector] = await embedTexts([text], 'RETRIEVAL_QUERY');
  return vector;
}
  */
import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { LRUCache } from 'lru-cache';
import { withRetry } from '../../utils/retry.js';
import { withTimeout } from '../../utils/timeout.js';

const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

export const EMBEDDING_MODEL = 'gemini-embedding-001';
export const EMBEDDING_DIMS = 768; // must match numDimensions in the Atlas vector index

const queryCache = new LRUCache({ max: 500, ttl: 60 * 60 * 1000 }); // repeated questions skip the API call

// Document ingestion embeds big batches, so it gets a longer timeout and more retries than a single query.
export async function embedTexts(texts, taskType = 'RETRIEVAL_DOCUMENT') {
  const isQuery = taskType === 'RETRIEVAL_QUERY';
  const res = await withRetry(
    () =>
      withTimeout(
        (signal) =>
          ai.models.embedContent({
            model: EMBEDDING_MODEL,
            contents: texts,
            config: { taskType, outputDimensionality: EMBEDDING_DIMS, abortSignal: signal },
          }),
        isQuery ? env.embedTimeoutMs : 60000,
        'gemini-embed'
      ),
    { label: 'gemini-embed', retries: isQuery ? 2 : 6 }
  );
  const vectors = (res.embeddings || []).map((e) => e.values);
  if (vectors.length !== texts.length) {
    throw new Error(`Embedding count mismatch: sent ${texts.length}, got ${vectors.length}`);
  }
  return vectors;
}

export async function embedQuery(text) {
  const key = text.trim().toLowerCase();
  const hit = queryCache.get(key);
  if (hit) return hit;
  const [vector] = await embedTexts([text], 'RETRIEVAL_QUERY');
  queryCache.set(key, vector);
  return vector;
}
