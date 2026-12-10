import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const METRICS = [
  ['retrieval_hit_rate', 'Hit rate', 'pct'],
  ['retrieval_mrr', 'MRR', 'num'],
  ['answer_rate', 'Answer rate', 'pct'],
  ['faithfulness', 'Faithfulness', 'pct'],
  ['answer_relevance', 'Relevance', 'pct'],
  ['citation_accuracy', 'Citation accuracy', 'pct'],
  ['latency_p50_ms', 'Latency p50', 'ms'],
  ['latency_p95_ms', 'Latency p95', 'ms'],
];

const fmt = (v, kind) => {
  if (v === null || v === undefined) return '–';
  if (kind === 'pct') return `${Math.round(v * 100)}%`;
  if (kind === 'ms') return `${(v / 1000).toFixed(1)} s`;
  return v.toFixed(2);
};

export default function EvalPage() {
  const [docs, setDocs] = useState([]);
  const [docId, setDocId] = useState('');
  const [result, setResult] = useState({ docId: '', run: null });
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  const run = result.docId === docId ? result.run : null;
  const running = run?.status === 'running';

  useEffect(() => {
    api('/api/documents')
      .then(({ documents }) => {
        const ready = documents.filter((d) => d.status === 'ready');
        setDocs(ready);
        setDocId(ready[0]?.id ?? '');
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!docId) return undefined;
    let cancelled = false;
    api(`/api/eval/documents/${docId}`)
      .then((data) => !cancelled && setResult({ docId, run: data.run }))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [docId, tick]);

  // poll while a run is in progress
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setTick((t) => t + 1), 4000);
    return () => clearInterval(timer);
  }, [running]);

  const start = async () => {
    setError('');
    try {
      const data = await api(`/api/eval/documents/${docId}/run`, { method: 'POST' });
      setResult({ docId, run: data.run });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Evaluate your document</h1>
        <p className="muted">
          Writes test questions from the document and scores the answers. The questions come from the document itself, so treat
          the scores as a health check.
        </p>
        {docs.length > 0 ? (
          <>
            <select value={docId} onChange={(e) => { setError(''); setDocId(e.target.value); }}>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>{' '}
            <button className="primary" onClick={start} disabled={running}>
              {running ? `Running ${run.progress.done}/${run.progress.total || '…'}` : 'Run evaluation'}
            </button>
          </>
        ) : (
          <p>Upload a document on the Chat tab first.</p>
        )}
      </div>

      {(error || run?.error) && <div className="alert">{error || run.error}</div>}

      {run?.summary && (
        <>
          <p>
            <b>{fmt(run.summary.overall_pass_rate, 'pct')}</b> of {run.summary.counts.total} questions passed
            {run.summary.skipped ? ` (${run.summary.skipped} skipped)` : ''} · {new Date(run.createdAt).toLocaleString()}
          </p>
          <div className="cards">
            {METRICS.map(([key, label, kind]) => (
              <div key={key} className="card">
                <div className="card-value">{fmt(run.summary[key], kind)}</div>
                <div className="card-label">{label}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {run?.items?.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Question</th><th>Result</th><th>Latency</th></tr></thead>
            <tbody>
              {run.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.question}</td>
                  <td><span className={`badge ${i.passed ? 'ok' : 'warn'}`}>{i.passed ? 'pass' : 'fail'}</span></td>
                  <td>{fmt(i.latencyMs, 'ms')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
