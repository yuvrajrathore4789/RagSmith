// Runs run(signal) but gives up after `ms`. The error is flagged so retry logic does not wait again.
export function withTimeout(run, ms, label = 'call') {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(Object.assign(new Error(`${label} timed out after ${ms}ms`), { status: 408, timedOut: true }));
    }, ms);
  });
  return Promise.race([run(controller.signal), timeout]).finally(() => clearTimeout(timer));
}