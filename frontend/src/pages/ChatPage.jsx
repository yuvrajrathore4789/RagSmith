import { useState } from 'react';
import DocumentsPanel from '../components/DocumentsPanel.jsx';
import ChatWindow from '../components/ChatWindow.jsx';
import CitationPanel from '../components/CitationPanel.jsx';

export default function ChatPage() {
  const [citation, setCitation] = useState(null);
  return (
    <div className="workspace">
      <DocumentsPanel />
      <ChatWindow onCite={setCitation} />
      <CitationPanel citation={citation} onClose={() => setCitation(null)} />
    </div>
  );
}