import { GoogleGenAI } from '@google/genai';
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
