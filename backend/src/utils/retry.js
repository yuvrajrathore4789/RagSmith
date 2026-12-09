const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const RETRYABLE_STATUS = [408, 429, 500, 502, 503, 504];
const RETRYABLE_CODES = ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'];

function isRetryable(err) {
  return (
    RETRYABLE_STATUS.includes(err.status) ||
    RETRYABLE_CODES.includes(err.code) ||
    /fetch failed|rate limit|quota|overloaded/i.test(err.message || '')
  );
}

// Exponential backoff with jitter. If the API says "retry in 34s", we honour that.
export async function withRetry(fn, { retries = 5, baseMs = 1000, maxMs = 60000, label = 'call' } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      const hinted = /retry in ([\d.]+)s/i.exec(err.message || '');
      const backoff = Math.min(maxMs, baseMs * 2 ** attempt) * (0.5 + Math.random() / 2);
      const wait = hinted ? Math.min(maxMs, Number(hinted[1]) * 1000 + 500) : backoff;
      console.warn(`[retry] ${label} failed (${err.status ?? err.code ?? err.message}), attempt ${attempt + 1}/${retries}, waiting ${Math.round(wait)}ms`);
      await sleep(wait);
    }
  }
}