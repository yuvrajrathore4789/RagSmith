import { useState } from 'react';
import { useAuth } from '../context/useAuth.js';

const POINTS = [
  'Answers cite the exact page they came from',
  'Says "not found" instead of guessing',
  'Guardrails and automated quality checks',
];

export default function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const isLogin = mode === 'login';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) await login({ email: form.email, password: form.password });
      else await register(form);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-split">
      <aside className="auth-hero">
        <div className="hero-brand">
          <span className="logo">R</span> RagSmith
        </div>

        <div className="hero-body">
          <h1>
            Ask your documents.
            <br />
            Trust every answer.
          </h1>
          <p className="hero-lead">Upload your PDF and Word files and get answers with the exact source passage.</p>
          <ul className="hero-points">
            {POINTS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>

        <div className="hero-foot">Your documents stay private to your account.</div>
      </aside>

      <main className="auth-pane">
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-head">
            <h2 className="auth-title">{isLogin ? 'Welcome back' : 'Create your account'}</h2>
            <p className="muted">{isLogin ? 'Sign in to continue.' : 'It only takes a few seconds.'}</p>
          </div>

          {!isLogin && (
            <label>
              Name
              <input value={form.name} onChange={set('name')} required maxLength={80} autoComplete="name" />
            </label>
          )}
          <label>
            Email
            <input type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
          </label>
          <label>
            Password
            <span className="pw">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={set('password')}
                required
                minLength={isLogin ? 1 : 8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                placeholder={isLogin ? '' : 'At least 8 characters'}
              />
              <button type="button" className="pw-toggle" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>

          {error && <div className="alert" role="alert">{error}</div>}

          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
          </button>

          <p className="auth-switch muted">
            {isLogin ? 'New to RagSmith?' : 'Already have an account?'}{' '}
            <button type="button" className="link" onClick={() => { setMode(isLogin ? 'register' : 'login'); setError(''); }}>
              {isLogin ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </form>
      </main>
    </div>
  );
}