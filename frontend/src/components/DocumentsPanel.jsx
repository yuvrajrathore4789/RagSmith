import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

const fmtSize = (bytes) => (bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

export default function DocumentsPanel() {
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    try {
      setDocs((await api('/api/documents')).documents);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // poll while anything is still being indexed
  const processing = docs.some((d) => d.status === 'processing');
  useEffect(() => {
    if (!processing) return undefined;
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [processing, load]);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      await api('/api/documents', { method: 'POST', form });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const remove = async (doc) => {
    if (!window.confirm(`Delete "${doc.name}" and its indexed text?`)) return;
    try {
      await api(`/api/documents/${doc.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <aside className="panel docs">
      <div className="panel-head">
        <h2>Documents</h2>
        <button className="primary small" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? 'Uploading…' : '+ Upload'}
        </button>
        <input ref={fileRef} type="file" accept=".pdf,.docx" hidden onChange={upload} />
      </div>
      <p className="muted small-text">PDF or DOCX, up to 15 MB. Only you can see your documents.</p>
      {error && <div className="alert">{error}</div>}

      <ul className="doc-list">
        {docs.length === 0 && <li className="muted">No documents yet. Upload one to get started.</li>}
        {docs.map((d) => (
          <li key={d.id} className="doc">
            <div className="doc-name" title={d.name}>{d.name}</div>
            <div className="doc-meta muted">
              {fmtSize(d.sizeBytes)}
              {d.pageCount ? ` · ${d.pageCount} pages` : ''}
              {d.status === 'ready' ? ` · ${d.chunkCount} passages` : ''}
            </div>
            {d.status === 'processing' && (
              <div>
                <div className="bar">
                  <span style={{ width: `${d.progress.total ? (d.progress.done / d.progress.total) * 100 : 5}%` }} />
                </div>
                <div className="muted small-text">
                  {d.progress.total ? `Indexing ${d.progress.done} / ${d.progress.total}` : 'Reading document…'}
                </div>
              </div>
            )}
            {d.status === 'failed' && <div className="alert small-text">{d.error ?? 'Processing failed'}</div>}
            <div className="doc-foot">
              <span className={`badge ${d.status === 'ready' ? 'ok' : d.status === 'failed' ? 'warn' : 'info'}`}>{d.status}</span>
              <button className="link" disabled={d.status === 'processing'} onClick={() => remove(d)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}