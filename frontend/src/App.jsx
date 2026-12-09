import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL;

export default function App() {
  const [state, setState] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API}/health`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => setState({ loading: false, data, error: null }))
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setState({ loading: false, data: null, error: err.message });
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 560, margin: '4rem auto', padding: '0 1rem' }}>
      <h1>Knowledge Assistant</h1>
      <p>API: <code>{API}</code></p>
      {state.loading && <p>Connecting to server…</p>}
      {state.error && <p style={{ color: 'crimson' }}>Could not reach server: {state.error}</p>}
      {state.data && <pre>{JSON.stringify(state.data, null, 2)}</pre>}
    </main>
  );
}