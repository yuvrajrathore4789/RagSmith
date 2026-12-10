import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { api, streamApi } from '../api/client.js';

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

// Turns a saved message from the API into the shape the chat UI renders.
const toUiMessage = (m) =>
  m.role === 'user'
    ? { role: 'user', content: m.content }
    : {
        role: 'assistant',
        content: m.content,
        citations: m.citations ?? [],
        abstained: m.meta?.abstained,
        mode: m.meta?.mode,
        latencyMs: m.meta?.latencyMs,
      };

export default function ChatWindow({ conversationId, onCite, onConversationChange }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const navigate = useNavigate();
  const ownId = useRef(null); // the conversation this window already shows, so opening it does not reload it
  const [useWeb, setUseWeb] = useState(true);
  const endRef = useRef(null);
  const [draft, setDraft] = useState(''); // answer text while it is streaming
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, draft]);

  // open a saved conversation when the URL points at one
  useEffect(() => {
    if (!conversationId) return undefined;
    if (ownId.current === conversationId) return undefined;
    let cancelled = false;
    setLoadingHistory(true);
    api(`/api/chat/conversations/${conversationId}/messages`)
      .then((data) => {
        if (cancelled) return;
        ownId.current = conversationId;
        setMessages(data.messages.map(toUiMessage));
        onCite(null);
      })
      .catch(() => {
        if (!cancelled) navigate('/', { replace: true }); // deleted or not yours
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId, navigate, onCite]);

  // "+ New" in the sidebar goes to "/": clear whatever was open
  useEffect(() => {
    if (!conversationId && ownId.current) {
      ownId.current = null;
      setMessages([]);
      onCite(null);
    }
  }, [conversationId, onCite]);

  const send = async (text = input) => {
    const question = text.trim();
    if (!question || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: question }]);
    setLoading(true);
    try {
      const r = await streamApi(
        '/api/chat/ask/stream',
        { question, ...(ownId.current && { conversationId: ownId.current }), useWeb },
        (event, data) => {
        if (event === 'token') setDraft((d) => (data.reset ? data.text : d + data.text));
        if (event === 'status') setVerifying(data.stage === 'verifying');
        }
       );
      ownId.current = r.conversationId;
      if (conversationId !== r.conversationId) navigate(`/c/${r.conversationId}`, { replace: true });
      onConversationChange?.();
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
      setDraft('');
      setVerifying(false);
    }
  };

  const newChat = () => {
    ownId.current = null;
    setMessages([]);
    onCite(null);
    navigate('/');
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
        {loadingHistory && <div className="muted">Loading conversation…</div>}
        {messages.length === 0 && !loadingHistory && (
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
        {loading && draft && <AssistantMessage msg={{ content: draft }} onCite={onCite} />}
        {loading && (
            <div className="bubble assistant muted thinking">
            {verifying ? 'Checking against sources' : draft ? 'Writing' : `Searching your documents${useWeb ? ' and the web' : ''}`}…
           </div>
        )}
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