import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client.js';

const SUGGESTIONS = [
  'Summarize the main topics of this document.',
  'What are the key definitions I should know?',
  'Explain the most important concept in simple words.',
];

// Turn plain [1] markers into clickable links, but only for citations that really exist.
function linkCitations(text, citations) {
  const valid = new Set(citations.map((c) => c.n));
  return text.replace(/(?<![\w\])])\[(\d+)\](?!\()/g, (match, n) => (valid.has(Number(n)) ? `[${n}](#cite-${n})` : match));
}

function AssistantMessage({ msg, onCite }) {
  const citations = msg.citations ?? [];
  const byNumber = new Map(citations.map((c) => [c.n, c]));
  return (
    <div className={`bubble assistant${msg.error ? ' error' : ''}`}>
      <div className="md">
        <ReactMarkdown
          components={{
            a: ({ href, children }) =>
              href?.startsWith('#cite-') ? (
                <button className="cite" onClick={() => onCite(byNumber.get(Number(href.slice(6))))}>[{children}]</button>
              ) : (
                <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
              ),
          }}
        >
          {linkCitations(msg.content, citations)}
        </ReactMarkdown>
      </div>

      {citations.length > 0 && (
        <div className="chips">
          {citations.map((c) => (
            <button key={c.n} className={`chip ${c.kind}`} onClick={() => onCite(c)} title={c.docName}>
              <b>{c.n}</b>
              <span>{c.kind === 'web' ? `Web: ${c.docName}` : c.docName}{c.page ? ` · p.${c.page}` : ''}</span>
            </button>
          ))}
        </div>
      )}

      {!msg.error && (
        <div className="meta">
          {msg.abstained && <span className="badge warn">Not found in your documents</span>}
          {msg.mode === 'mixed' && <span className="badge info">Documents + web</span>}
          {msg.mode === 'web_only' && <span className="badge info">Web only</span>}
          {msg.verified === true && <span className="badge ok">Verified against sources</span>}
          {msg.latencyMs != null && <span>{(msg.latencyMs / 1000).toFixed(1)}s</span>}
          {msg.tokens ? <span>{msg.tokens.toLocaleString()} tokens</span> : null}
        </div>
      )}
    </div>
  );
}

export default function ChatWindow({ onCite }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [useWeb, setUseWeb] = useState(true);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const send = async (text = input) => {
    const question = text.trim();
    if (!question || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: question }]);
    setLoading(true);
    try {
      const r = await api('/api/chat/ask', { method: 'POST', body: { question, conversationId, useWeb } });
      setConversationId(r.conversationId);
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: r.answer,
          citations: r.citations ?? [],
          abstained: r.abstained,
          mode: r.mode,
          latencyMs: r.latencyMs,
          tokens: r.totals?.totalTokens,
          verified: r.guardrails?.output?.passed ?? null,
        },
      ]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', error: true, content: err.message }]);
    } finally {
      setLoading(false);
    }
  };

  const newChat = () => {
    setMessages([]);
    setConversationId(null);
    onCite(null);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <section className="chat">
      <div className="chat-head">
        <h2>Ask your documents</h2>
        <button className="ghost" onClick={newChat} disabled={messages.length === 0}>New chat</button>
      </div>

      <div className="messages">
        {messages.length === 0 && (
          <div className="empty">
            <h3>What would you like to know?</h3>
            <p className="muted">Answers cite the exact passages they came from. If your documents don't contain the answer, I'll say so instead of guessing.</p>
            <div className="suggest">
              {SUGGESTIONS.map((s) => (
                <button key={s} className="chip plain" onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="bubble user">{m.content}</div>
          ) : (
            <AssistantMessage key={i} msg={m} onCite={onCite} />
          )
        )}
        {loading && <div className="bubble assistant muted thinking">Searching your documents{useWeb ? ' and the web' : ''}…</div>}
        <div ref={endRef} />
      </div>

      <div className="composer">
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask a question about your documents…  (Enter to send, Shift+Enter for a new line)"
          maxLength={1000}
        />
        <div className="composer-row">
          <label className="toggle">
            <input type="checkbox" checked={useWeb} onChange={(e) => setUseWeb(e.target.checked)} />
            Also search the web
          </label>
          <button className="primary" onClick={() => send()} disabled={loading || !input.trim()}>Send</button>
        </div>
      </div>
    </section>
  );
}