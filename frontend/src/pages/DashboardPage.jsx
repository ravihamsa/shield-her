import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useContacts } from '../lib/useContacts.js';
import { useSosFlow } from '../lib/useSosFlow.js';
import { SosBigButton, SosConfirmModal, SosResultPanel } from '../components/SosComponents.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const { contacts } = useContacts();
  const sos = useSosFlow({ userName: user?.name, contacts, source: 'BUTTON' });
  const [activeTimer, setActiveTimer] = useState(null);

  useEffect(() => {
    try {
      const t = JSON.parse(localStorage.getItem('shieldher:timer') || 'null');
      if (t && new Date(t.endsAt) > new Date()) setActiveTimer(t);
    } catch { /* ignore */ }
  }, [sos.phase]);

  const voiceSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  return (
    <>
      <h1>Hi {user?.name?.split(' ')[0] || 'there'} 👋</h1>
      <p className="muted">You&apos;re signed in as {user?.email}. {contacts.length} trusted contact{contacts.length === 1 ? '' : 's'} saved.</p>

      <section className="card center" aria-labelledby="sos-heading">
        <h2 id="sos-heading">Emergency SOS</h2>
        {sos.phase === 'idle' && <SosBigButton onClick={sos.requestActivation} />}
        {sos.phase === 'locating' && (
          <div role="status" aria-live="polite">
            <p style={{ fontSize: '2.5rem' }} aria-hidden="true">📍</p>
            <p><strong>Getting your location…</strong></p>
            <p className="muted">Allow location permission if asked. Your SOS will still be prepared if location is unavailable.</p>
          </div>
        )}
        {sos.phase === 'ready' && (
          <>
            <SosResultPanel message={sos.message} coords={sos.coords} contacts={contacts} error={sos.error} />
            <button type="button" className="btn btn-secondary" onClick={sos.reset}>Done — back to SOS button</button>
          </>
        )}
      </section>

      {activeTimer && (
        <div className="alert alert-warn" role="status">
          ⏱️ Safety timer running until {new Date(activeTimer.endsAt).toLocaleTimeString()}
          {activeTimer.label ? ` — ${activeTimer.label}` : ''}.{' '}
          <Link to="/timer">Open timer</Link>
        </div>
      )}

      <div className="grid2">
        <section className="card">
          <h2>⏱️ Safety timer</h2>
          <p className="muted">Going somewhere? Set a countdown. If it expires, an alert is recorded{contacts.length ? ' — keep the tab open for browser alerts' : ''}.</p>
          <Link className="btn btn-block" to="/timer">Set a timer</Link>
        </section>
        <section className="card">
          <h2>🎙️ Voice SOS</h2>
          <p className="muted">
            {voiceSupported
              ? 'Say your trigger phrase hands-free (supported browsers only). A manual SOS button is always available too.'
              : 'Voice recognition is not supported in this browser, but the manual SOS button above always works.'}
          </p>
          <Link className="btn btn-block" to="/voice">Voice SOS</Link>
        </section>
        <section className="card">
          <h2>👥 Emergency contacts</h2>
          <p className="muted">{contacts.length ? `${contacts.map((c) => c.name).slice(0, 3).join(', ')}${contacts.length > 3 ? '…' : ''}` : 'No contacts yet — add people you trust so they can be reached fast.'}</p>
          <Link className="btn btn-secondary btn-block" to="/contacts">Manage contacts</Link>
        </section>
        <section className="card">
          <h2>🕘 History</h2>
          <p className="muted">Previous SOS and safety-timer events, with dates, times and statuses.</p>
          <Link className="btn btn-secondary btn-block" to="/history">View history</Link>
        </section>
      </div>

      {sos.phase === 'confirming' && (
        <SosConfirmModal onCancel={sos.cancel} onConfirm={() => sos.confirmActivation('BUTTON')} />
      )}
    </>
  );
}
