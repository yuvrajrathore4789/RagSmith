const isHttp = (url) => /^https?:\/\//i.test(url ?? '');

export default function CitationPanel({ citation, onClose }) {
  return (
    <aside className="panel citation">
      <div className="panel-head">
        <h2>Source</h2>
        {citation && <button className="ghost small" onClick={onClose}>Close</button>}
      </div>
      {!citation ? (
        <p className="muted">Click a citation such as [1] in an answer to see the exact passage it came from.</p>
      ) : (
        <div>
          <span className={`badge ${citation.kind === 'web' ? 'info' : 'ok'}`}>
            {citation.kind === 'web' ? 'Web result' : 'Your document'}
          </span>
          <h3>{citation.docName}</h3>
          {citation.page ? <p className="muted">Page {citation.page}</p> : null}
          <blockquote>{citation.snippet}…</blockquote>
          {isHttp(citation.url) && (
            <a href={citation.url} target="_blank" rel="noopener noreferrer">Open source ↗</a>
          )}
        </div>
      )}
    </aside>
  );
}