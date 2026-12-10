//new file

import { describe, it, expect, vi } from 'vitest';
import { withTimeout } from '../src/utils/timeout.js';
import { withRetry } from '../src/utils/retry.js';

describe('withTimeout', () => {
  it('rejects slow calls with a timedOut error and aborts the signal', async () => {
    let aborted = false;
    const run = (signal) => new Promise(() => signal.addEventListener('abort', () => (aborted = true)));
    await expect(withTimeout(run, 20, 'slow')).rejects.toMatchObject({ timedOut: true, status: 408 });
    expect(aborted).toBe(true);
  });

  it('returns the result of fast calls', async () => {
    await expect(withTimeout(async () => 'ok', 100)).resolves.toBe('ok');
  });
});

describe('withRetry', () => {
  it('does not retry timeouts', async () => {
    const fn = vi.fn().mockRejectedValue(Object.assign(new Error('x timed out'), { status: 408, timedOut: true }));
    await expect(withRetry(fn, { retries: 3, baseMs: 1 })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('fails at once on statuses listed in noRetryStatus', async () => {
    const fn = vi.fn().mockRejectedValue(Object.assign(new Error('rate limit'), { status: 429 }));
    await expect(withRetry(fn, { retries: 3, baseMs: 1, noRetryStatus: [429] })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('still retries transient errors', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('bad gateway'), { status: 502 }))
      .mockResolvedValue('ok');
    await expect(withRetry(fn, { retries: 2, baseMs: 1, maxMs: 5 })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});