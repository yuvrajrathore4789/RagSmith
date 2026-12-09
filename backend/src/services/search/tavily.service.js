import { tavily } from '@tavily/core';
import { LRUCache } from 'lru-cache';
import { env } from '../../config/env.js';
import { withRetry } from '../../utils/retry.js';

const client = env.tavilyApiKey ? tavily({ apiKey: env.tavilyApiKey }) : null;
const cache = new LRUCache({ max: 200, ttl: 30 * 60 * 1000 }); // saves free-tier search credits

const hostname = (url) => {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
};

// Returns web results shaped like document chunks, so the rest of the pipeline treats them the same way.
export async function searchWeb(query, { maxResults = 4 } = {}) {
  if (!client) throw new Error('Web search is not configured (no TAVILY_API_KEY)');
  const key = query.toLowerCase().trim();
  const hit = cache.get(key);
  if (hit) return hit;

  const res = await withRetry(() => client.search(query, { maxResults, searchDepth: 'basic' }), {
    retries: 2,
    maxMs: 8000,
    label: 'tavily',
  });

  const results = (res.results ?? []).map((r) => ({
    kind: 'web',
    _id: r.url,
    docName: r.title || hostname(r.url),
    url: r.url,
    text: String(r.content ?? '').slice(0, 1000),
    page: null,
    documentId: null,
  }));
  cache.set(key, results);
  return results;
}