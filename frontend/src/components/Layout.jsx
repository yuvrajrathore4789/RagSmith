import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">R</span> RagSmith
        </div>
        <nav>
          <NavLink to="/" end>Chat</NavLink>
          <NavLink to="/eval">Evaluation</NavLink>
        </nav>
        <div className="who">
          <span className="muted">{user.email}</span>
          <button className="ghost" onClick={logout}>Sign out</button>
        </div>
      </header>
      <main className="content">{children}</main>
    </div>
  );
}