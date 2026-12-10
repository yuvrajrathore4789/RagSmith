const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const RETRYABLE_STATUS = [408, 429, 500, 502, 503, 504];
const RETRYABLE_CODES = ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'];

export function isRetryable(err) {
  return (
    RETRYABLE_STATUS.includes(err.status) ||
    RETRYABLE_CODES.includes(err.code) ||
    /fetch failed|connection error|timed? ?out|rate limit|quota|overloaded|json_validate_failed/i.test(err.message || '')
  );
}

// Providers say things like "retry in 34s", "try again in 7.88s" or "try again in 330ms"
function hintedDelayMs(err) {
  const m = /(?:retry|try again) in ([\d.]+)\s*(ms|s)/i.exec(err.message || '');
  if (!m) return null;
  return Number(m[1]) * (m[2].toLowerCase() === 'ms' ? 1 : 1000);
}

// Exponential backoff with jitter. If the provider asks for a wait longer than maxMs, fail fast.
/*export async function withRetry(fn, { retries = 5, baseMs = 1000, maxMs = 60000, label = 'call' } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      const hinted = hintedDelayMs(err);
      if (hinted !== null && hinted > maxMs) throw err;
      const backoff = Math.min(maxMs, baseMs * 2 ** attempt) * (0.5 + Math.random() / 2);
      const wait = hinted !== null ? hinted + 500 : backoff;
      console.warn(
        `[retry] ${label} failed (${err.status ?? err.code ?? err.message}), attempt ${attempt + 1}/${retries}, waiting ${Math.round(wait)}ms`
      );
      await sleep(wait);
    }
  }
}*/

// noRetryStatus: statuses that should fail at once (e.g. 429 when another provider can take over).
export async function withRetry(fn, { retries = 5, baseMs = 1000, maxMs = 60000, label = 'call', noRetryStatus = [] } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isRetryable(err) || err.timedOut || noRetryStatus.includes(err.status)) throw err;
      const hinted = hintedDelayMs(err);
      if (hinted !== null && hinted > maxMs) throw err;
      const backoff = Math.min(maxMs, baseMs * 2 ** attempt) * (0.5 + Math.random() / 2);
      const wait = hinted !== null ? hinted + 500 : backoff;
      console.warn(
        `[retry] ${label} failed (${err.status ?? err.code ?? err.message}), attempt ${attempt + 1}/${retries}, waiting ${Math.round(wait)}ms`
      );
      await sleep(wait);
    }
  }
}