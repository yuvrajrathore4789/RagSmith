const API = import.meta.env.VITE_API_URL;
const TOKEN_KEY = 'ragsmith_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    payload = form; // the browser sets the multipart header itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError('Cannot reach the server. It may be waking up, so try again in a moment.', 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('ragsmith:unauthorized'));
    const detail = data.details?.[0] ? ` (${data.details[0].field}: ${data.details[0].message})` : '';
    throw new ApiError((data.error ?? `Request failed (${res.status})`) + detail, res.status);
  }
  return data;
}

// POST that reads server-sent events. Calls onEvent for status/token and returns the final result.
export async function streamApi(path, body, onEvent) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. It may be waking up, so try again in a moment.', 0);
  }
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('ragsmith:unauthorized'));
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop(); // keep the unfinished block
    for (const block of blocks) {
      const event = block.match(/^event: (.*)$/m)?.[1];
      const data = JSON.parse(block.match(/^data: (.*)$/m)?.[1] ?? '{}');
      if (event === 'final') return data;
      if (event === 'error') throw new ApiError(data.error, data.status);
      onEvent(event, data);
    }
  }
  throw new ApiError('The connection closed before the answer finished. Please try again.', 0);
}