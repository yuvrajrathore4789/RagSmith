import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';

export default function ConversationsPanel({ activeId, refreshKey }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0); // bumped after a delete

  // reload when the parent says an answer was saved (refreshKey) or after a delete (reloadKey)
  useEffect(() => {
    let cancelled = false;
    api('/api/chat/conversations')
      .then((data) => {
        if (!cancelled) setItems(data.conversations);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, reloadKey]);

  const remove = async (conversation) => {
    if (!window.confirm(`Delete the chat "${conversation.title}"?`)) return;
    try {
      await api(`/api/chat/conversations/${conversation.id}`, { method: 'DELETE' });
      if (conversation.id === activeId) navigate('/');
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <aside className="panel chats">
      <div className="panel-head">
        <h2>Chats</h2>
        <button className="primary small" onClick={() => navigate('/')}>+ New</button>
      </div>
      {error && <div className="alert">{error}</div>}
      <ul className="chat-list">
        {items.length === 0 && <li className="muted small-text">Your conversations will appear here.</li>}
        {items.map((c) => (
          <li key={c.id} className={`chat-item${c.id === activeId ? ' active' : ''}`}>
            <button className="chat-open" title={c.title} onClick={() => navigate(`/c/${c.id}`)}>{c.title}</button>
            <button className="chat-del" aria-label={`Delete ${c.title}`} onClick={() => remove(c)}>✕</button>
          </li>
        ))}
      </ul>
    </aside>
  );
}