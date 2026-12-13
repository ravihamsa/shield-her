import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';

function Shell({ title, children, footer }) {
  return (
    <main className="layout">
      <h1 className="center">🛡️ SHIELD HER</h1>
      <section className="card" aria-labelledby="auth-heading" style={{ maxWidth: 460, margin: '1rem auto' }}>
        <h2 id="auth-heading" className="center">{title}</h2>
        {children}
        <p className="center muted small mt">{footer}</p>
      </section>
    </main>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try { await login(email.trim(), password); navigate('/'); }
    catch (err) { setError(err.status === 401 ? 'Incorrect email or password.' : (err.message || 'Could not log in. Is the backend running?')); }
    finally { setBusy(false); }
  }

  return (
    <Shell title="Log in"
      footer={<>New to SHIELD HER? <Link to="/register">Create an account</Link></>}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="login-email">Email</label>
          <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="muted small center mt">If you can&apos;t log in offline, log in once while online — contacts and history stay available on this device afterwards.</p>
    </Shell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    if (password.length < 6) { setError('Password must be at least 6 characters.'); setBusy(false); return; }
    try { await register(name.trim(), email.trim(), password); navigate('/'); }
    catch (err) { setError(err.message || 'Could not create account.'); }
    finally { setBusy(false); }
  }

  return (
    <Shell title="Create your account"
      footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="reg-name">Your name</label>
          <input id="reg-name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="reg-email">Email</label>
          <input id="reg-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="reg-password">Password (at least 6 characters)</label>
          <input id="reg-password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="muted small center mt">Your account is stored in the backend database (Supabase Postgres when configured). Add trusted contacts right after signing up.</p>
    </Shell>
  );
}
