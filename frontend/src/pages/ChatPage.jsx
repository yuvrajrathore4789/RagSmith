import { useState } from 'react';
import { useParams } from 'react-router-dom';
import ConversationsPanel from '../components/ConversationsPanel.jsx';
import DocumentsPanel from '../components/DocumentsPanel.jsx';
import ChatWindow from '../components/ChatWindow.jsx';
import CitationPanel from '../components/CitationPanel.jsx';

export default function ChatPage() {
  const { id } = useParams(); // undefined for a new chat
  const [citation, setCitation] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0); // bumped after each answer so the chat list reloads

  return (
    <div className="workspace">
      <div className="left-col">
        <ConversationsPanel activeId={id} refreshKey={refreshKey} />
        <DocumentsPanel />
      </div>
      <ChatWindow
        conversationId={id ?? null}
        onCite={setCitation}
        onConversationChange={() => setRefreshKey((k) => k + 1)}
      />
      <CitationPanel citation={citation} onClose={() => setCitation(null)} />
    </div>
  );
}