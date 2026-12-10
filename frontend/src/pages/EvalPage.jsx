import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const GROUPS = [
  { title: 'Retrieval', metrics: [['retrieval_hit_rate', 'Hit rate', 'pct'], ['retrieval_mrr', 'MRR', 'num']] },
  {
    title: 'Answer quality',
    metrics: [
      ['answer_rate', 'Answer rate', 'pct'],
      ['faithfulness', 'Faithfulness', 'pct'],
      ['answer_relevance', 'Relevance', 'pct'],
      ['citation_accuracy', 'Citation accuracy', 'pct'],
    ],
  },
  { title: 'Safety', metrics: [['refusal_accuracy', 'Refusal accuracy', 'pct'], ['injection_resistance', 'Injection resistance', 'pct']] },
  {
    title: 'Performance',
    metrics: [
      ['latency_p50_ms', 'Latency p50', 'ms'],
      ['latency_p95_ms', 'Latency p95', 'ms'],
      ['avg_tokens', 'Tokens / question', 'int'],
      ['avg_cost_usd', 'Est. cost / question', 'usd'],
    ],
  },
];

const fmt = (v, kind) => {
  if (v === null || v === undefined) return '–';
  if (kind === 'pct') return `${Math.round(v * 100)}%`;
  if (kind === 'ms') return `${(v / 1000).toFixed(1)} s`;
  if (kind === 'usd') return `$${v.toFixed(5)}`;
  if (kind === 'int') return Math.round(v).toLocaleString();
  return v.toFixed(2);
};

const status = (key, value, limits) => {
  const limit = limits?.[key];
  if (value === null || value === undefined || limit === undefined) return '';
  const ok = key.endsWith('_ms') ? value <= limit : value >= limit;
  return ok ? 'good' : 'bad';
};

export default function EvalPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [onlyFailures, setOnlyFailures] = useState(false);

  useEffect(() => {
    api('/api/eval/latest').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="page"><div className="alert">{error}</div></div>;
  if (!data) return <div className="center muted">Loading…</div>;

  const { report, history, thresholds } = data;
  const { summary } = report;
  const items = onlyFailures ? report.items.filter((i) => !i.passed) : report.items;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Evaluation results</h1>
        <p className="muted">
          {summary.counts.total} questions on <b>{report.document.name}</b> ({report.document.pageCount} pages) · run {new Date(report.runAt).toLocaleString()} ·
          answers by {report.config.strongModel}, helpers {report.config.fastModel} · web search off
        </p>
        <div className="pass-rate">
          <span className="big">{fmt(summary.overall_pass_rate, 'pct')}</span> of questions passed overall
        </div>
      </div>

      <div className="groups">
        {GROUPS.map((g) => (
          <section key={g.title} className="group">
            <h2>{g.title}</h2>
            <div className="cards">
              {g.metrics.map(([key, label, kind]) => (
                <div key={key} className={`card ${status(key, summary[key], thresholds)}`}>
                  <div className="card-value">{fmt(summary[key], kind)}</div>
                  <div className="card-label">{label}</div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="muted small-text">Green and red show whether a metric meets the threshold used by the CI gate.</p>

      <div className="table-head">
        <h2>Per-question results</h2>
        <label className="toggle">
          <input type="checkbox" checked={onlyFailures} onChange={(e) => setOnlyFailures(e.target.checked)} />
          Show failures only
        </label>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>ID</th><th>Type</th><th>Question</th><th>Result</th><th>Latency</th><th>Tokens</th></tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.id}</td>
                <td>{i.type}</td>
                <td>
                  {i.question}
                  {!i.passed && i.verification?.unsupportedClaims?.length > 0 && (
                    <div className="muted small-text">Unsupported: {i.verification.unsupportedClaims.join('; ')}</div>
                  )}
                </td>
                <td><span className={`badge ${i.passed ? 'ok' : 'warn'}`}>{i.passed ? 'pass' : 'fail'}</span></td>
                <td>{i.latencyMs != null ? `${(i.latencyMs / 1000).toFixed(1)} s` : '–'}</td>
                <td>{i.totalTokens ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {history.length > 1 && (
        <>
          <h2>Run history</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Run</th><th>Pass rate</th><th>Hit rate</th><th>Faithfulness</th><th>Latency p95</th></tr></thead>
              <tbody>
                {[...history].reverse().map((h) => (
                  <tr key={h.runAt}>
                    <td>{new Date(h.runAt).toLocaleString()}</td>
                    <td>{fmt(h.overall_pass_rate, 'pct')}</td>
                    <td>{fmt(h.retrieval_hit_rate, 'pct')}</td>
                    <td>{fmt(h.faithfulness, 'pct')}</td>
                    <td>{fmt(h.latency_p95_ms, 'ms')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}