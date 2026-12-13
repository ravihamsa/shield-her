import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { api, getQueue } from '../lib/api.js';
import { dbClearAll, dbGetAll } from '../lib/localDb.js';
import { isDiscreet, setDiscreet } from '../components/Layout.jsx';
import { isSupabaseConfigured, supabase, supabaseProjectRef } from '../supabaseClient.js';

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [queued, setQueued] = useState(0);
  const [discreet, setDiscreetState] = useState(isDiscreet());
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [notif, setNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');

  useEffect(() => {
    (async () => {
      try { setHealth(await api.health()); }
      catch { setHealthError('Backend unreachable. The app still works offline with local data.'); }
      setQueued((await getQueue()).length);
    })();
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    const onInstall = (e) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', onInstall);
    return () => {
      window.removeEventListener('online', on); window.removeEventListener('offline', off);
      window.removeEventListener('beforeinstallprompt', onInstall);
    };
  }, []);

  async function exportData() {
    const data = {
      exportedAt: new Date().toISOString(),
      user: user ? { id: user.id, name: user.name, email: user.email } : null,
      contacts: await dbGetAll('contacts'),
      incidents: await dbGetAll('incidents'),
      queue: await getQueue()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `shield-her-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setNotice('Your data export was downloaded.');
  }

  async function clearLocal() {
    await dbClearAll();
    setConfirmClear(false);
    setQueued(0);
    setNotice('Local data cleared on this device. Records already synced to the server are NOT deleted by this — delete them from History/Contacts if needed.');
    // Local auth was cleared by dbClearAll; reflect logout in UI.
    logout();
  }

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  const geoSupported = 'geolocation' in navigator;
  const voiceSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  return (
    <>
      <h1>⚙️ Settings, privacy &amp; connections</h1>

      {notice && <div className="alert alert-ok" role="status">{notice}</div>}

      <section className="card" aria-labelledby="conn-heading">
        <h2 id="conn-heading">Connections</h2>
        <dl>
          <dt className="muted">Internet</dt>
          <dd style={{ margin: '0 0 .5rem' }}>{online ? '🟢 Online' : '🔴 Offline (local features still work)'}</dd>
          <dt className="muted">Java backend (Spring Boot)</dt>
          <dd style={{ margin: '0 0 .5rem' }}>
            {health ? <>🟢 {health.service} — database: <strong>{health.database}</strong></> : `🔴 ${healthError || 'checking…'}`}
          </dd>
          <dt className="muted">Supabase</dt>
          <dd style={{ margin: '0 0 .5rem' }}>
            {isSupabaseConfigured
              ? <>🟢 Frontend client configured ({supabaseProjectRef}){supabase ? '' : ''}. Backend database: <strong>{health?.database || '…'}</strong></>
              : health?.supabaseConfigured
                ? <>🟢 Backend connected ({health.database}) — frontend anon key not set in this build</>
                : <>⚪ Not configured in this build — backend is using its local fallback database. Set <code>SUPABASE_DB_URL</code> for the backend and <code>VITE_SUPABASE_URL</code>/<code>VITE_SUPABASE_ANON_KEY</code> for the frontend (see README).</>}
          </dd>
          <dt className="muted">Queued actions waiting to sync</dt>
          <dd style={{ margin: '0 0 .5rem' }}>{queued}</dd>
        </dl>
        {installPrompt
          ? <button type="button" className="btn" onClick={installApp}>📲 Install SHIELD HER app</button>
          : <p className="muted small">To install: use your browser menu → “Add to Home screen” / “Install app”. Installed PWAs work offline with cached pages.</p>}
      </section>

      <section className="card" aria-labelledby="perm-heading">
        <h2 id="perm-heading">Permissions on this device</h2>
        <ul>
          <li>Location (SOS): {geoSupported ? 'supported — asked only when you activate SOS' : 'not supported'}</li>
          <li>Microphone / voice: {voiceSupported ? 'supported — asked only when you start listening' : 'not supported in this browser'}</li>
          <li>Notifications (timer expiry): {notif}
            {notif === 'default' && (
              <> — <button type="button" className="btn btn-ghost btn-sm" onClick={async () => setNotif(await Notification.requestPermission())}>Allow</button></>
            )}
          </li>
        </ul>
        <p className="muted small">You can revoke these anytime in your browser’s site settings. SHIELD HER only requests a permission when the related feature is used.</p>
      </section>

      <section className="card" aria-labelledby="privacy-heading">
        <h2 id="privacy-heading">Privacy &amp; security</h2>
        <ul>
          <li>Contacts and incident history are stored on this device first (IndexedDB) and synced to your account (Supabase Postgres via the Java backend) when online.</li>
          <li>You control saved contacts and history: edit/delete them in <Link to="/contacts">Contacts</Link> and <Link to="/history">History</Link>, or clear local data below.</li>
          <li>Passwords are hashed (BCrypt) by the backend; sessions use a signed JWT kept on this device.</li>
          <li>SHIELD HER never claims an emergency message was delivered — SMS/Share delivery is handled by your phone apps.</li>
        </ul>
        <div className="switch-row">
          <span><strong>Discreet mode</strong><br /><span className="muted small">Neutral colours and a plainer heading.</span></span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-pressed={discreet}
            onClick={() => { const v = !discreet; setDiscreet(v); setDiscreetState(v); }}
          >
            {discreet ? 'On' : 'Off'}
          </button>
        </div>
        <p className="muted small mt">Voice trigger &amp; microphone: <Link to="/voice">Voice SOS page</Link>. Quick exit (top bar) instantly leaves to Google.</p>
      </section>

      <section className="card" aria-labelledby="data-heading">
        <h2 id="data-heading">Your data on this device</h2>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={exportData}>⬇️ Export my data (JSON)</button>
          {!confirmClear ? (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmClear(true)}>Clear local data…</button>
          ) : (
            <>
              <span role="alert">Clear contacts, history, queue and sign-in on this device?</span>
              <button type="button" className="btn btn-danger btn-sm" onClick={clearLocal}>Yes, clear</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmClear(false)}>Keep</button>
            </>
          )}
        </div>
        <p className="muted small mt">Clearing local data signs you out on this device. Server-side records are deleted individually from Contacts/History.</p>
      </section>
    </>
  );
}
