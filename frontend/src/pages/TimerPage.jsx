import { useCallback, useEffect, useRef, useState } from 'react';
import { api, queueAction } from '../lib/api.js';
import { recordIncident } from '../lib/sos.js';

const PRESETS = [
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '2 hours', minutes: 120 }
];

function fmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [640, 880, 640].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; g.gain.value = 0.15;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.35);
      o.stop(ctx.currentTime + i * 0.35 + 0.25);
    });
  } catch { /* audio unsupported */ }
}

export default function TimerPage() {
  const [label, setLabel] = useState('');
  const [customMinutes, setCustomMinutes] = useState('45');
  const [timer, setTimer] = useState(() => {
    try { return JSON.parse(localStorage.getItem('shieldher:timer') || 'null'); } catch { return null; }
  });
  const [remainingMs, setRemainingMs] = useState(timer ? new Date(timer.endsAt) - Date.now() : 0);
  const [expired, setExpired] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const firedRef = useRef(false);

  const persist = useCallback((t) => {
    if (t) localStorage.setItem('shieldher:timer', JSON.stringify(t));
    else localStorage.removeItem('shieldher:timer');
    setTimer(t);
  }, []);

  const handleExpire = useCallback(async (t) => {
    if (firedRef.current) return;
    firedRef.current = true;
    setExpired(true);
    beep();
    if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 600]);
    if (notifPermission === 'granted' && 'Notification' in window) {
      try { new Notification('SHIELD HER safety timer expired', { body: 'Your safety timer has finished. Check in with your contacts if you need help.' }); } catch { /* ignore */ }
    }
    await recordIncident({
      type: 'TIMER',
      title: 'Safety timer expired',
      details: `${t.label || 'Safety timer'} (${t.durationSeconds}s) expired at ${new Date().toLocaleString()}. This records the expiry in this app only — no message was sent automatically.`,
      status: 'EXPIRED'
    });
    if (t.backendId) {
      try { await api.updateTimerStatus(t.backendId, 'EXPIRED'); }
      catch { await queueAction('TIMER_STATUS', { id: t.backendId, status: 'EXPIRED' }, null); }
    }
    persist(null);
  }, [notifPermission, persist]);

  // Tick + survive refresh: remaining is always recomputed from the stored endsAt.
  useEffect(() => {
    if (!timer) return;
    const iv = setInterval(() => {
      const left = new Date(timer.endsAt) - Date.now();
      setRemainingMs(left);
      if (left <= 0) { clearInterval(iv); handleExpire(timer); }
    }, 250);
    // Catch a timer that expired while the page was closed/refreshed.
    if (new Date(timer.endsAt) - Date.now() <= 0) handleExpire(timer);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer?.endsAt]);

  useEffect(() => { if (timer) firedRef.current = false; }, [timer?.endsAt]);

  async function start(minutes) {
    setError(''); setNotice(''); setExpired(false);
    const mins = Number(minutes);
    if (!mins || mins <= 0 || mins > 1440) { setError('Please choose a duration between 1 minute and 24 hours.'); return; }
    const seconds = Math.round(mins * 60);
    const now = new Date();
    const t = {
      label: label.trim() || null,
      durationSeconds: seconds,
      startedAt: now.toISOString(),
      endsAt: new Date(now.getTime() + seconds * 1000).toISOString(),
      backendId: null
    };
    persist(t);
    setRemainingMs(seconds * 1000);
    try {
      const saved = await api.createTimer({ label: t.label, durationSeconds: seconds });
      t.backendId = saved.id;
      persist({ ...t });
      setNotice('Timer saved to your account and running on this device.');
    } catch {
      setNotice('Timer is running on this device (offline — it will sync when you create timers online).');
    }
  }

  async function stop(status) {
    const t = timer;
    persist(null);
    setExpired(false);
    if (t) {
      await recordIncident({
        type: 'TIMER',
        title: status === 'CANCELLED' ? 'Safety timer cancelled' : 'Safety timer completed',
        details: `${t.label || 'Safety timer'} (${t.durationSeconds}s) ${status === 'CANCELLED' ? 'cancelled' : 'marked complete'} by user.`,
        status
      });
      if (t.backendId) {
        try { await api.updateTimerStatus(t.backendId, status); }
        catch { await queueAction('TIMER_STATUS', { id: t.backendId, status }, null); }
      }
    }
    setNotice(status === 'CANCELLED' ? 'Timer cancelled.' : 'Timer completed — glad you checked in.');
  }

  async function requestNotifications() {
    if (!('Notification' in window)) return;
    const p = await Notification.requestPermission();
    setNotifPermission(p);
  }

  return (
    <>
      <h1>⏱️ Safety timer</h1>
      <p className="muted">For a journey or activity: set a countdown, and if it expires without you cancelling, SHIELD HER alerts you on this device and records it in History.</p>

      <div className="alert alert-warn" role="note">
        ⚠️ <strong>Browser limitation:</strong> timers run while this site is open. Browsers may pause or throttle
        background tabs, and a closed phone/browser can delay alerts. Keep SHIELD HER open (and consider installing
        it) during your journey — the timer still survives page refreshes.
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-ok" role="status">{notice}</div>}
      {expired && (
        <div className="alert alert-error" role="alert">
          🚨 Your safety timer expired. If you need help, press the SOS button on the Home screen.
          <div className="mt"><button type="button" className="btn btn-secondary btn-sm" onClick={() => setExpired(false)}>Dismiss</button></div>
        </div>
      )}

      {!timer ? (
        <section className="card" aria-labelledby="timer-setup-heading">
          <h2 id="timer-setup-heading">Start a timer</h2>
          <div className="field">
            <label htmlFor="timer-label">Label (optional)</label>
            <input id="timer-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Walk home from station" />
          </div>
          <div className="chip-row" role="group" aria-label="Timer presets">
            {PRESETS.map((p) => (
              <button key={p.minutes} type="button" className="chip" onClick={() => start(p.minutes)}>{p.label}</button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="timer-custom">Custom duration (minutes)</label>
            <input id="timer-custom" type="number" min="1" max="1440" inputMode="numeric" value={customMinutes} onChange={(e) => setCustomMinutes(e.target.value)} />
          </div>
          <button type="button" className="btn btn-block" onClick={() => start(customMinutes)}>Start timer</button>

          <div className="mt">
            <p className="muted small">
              Browser notifications on expiry: <strong>{notifPermission}</strong>
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                <> — <button type="button" className="btn btn-ghost btn-sm" onClick={requestNotifications}>Allow notifications</button></>
              )}
            </p>
          </div>
        </section>
      ) : (
        <section className="card center" aria-labelledby="timer-running-heading">
          <h2 id="timer-running-heading">{timer.label || 'Safety timer running'}</h2>
          <div className="countdown-display" role="timer" aria-label={`Time remaining ${fmt(remainingMs)}`}>{fmt(remainingMs)}</div>
          <p className="muted">Started {new Date(timer.startedAt).toLocaleTimeString()} · ends {new Date(timer.endsAt).toLocaleTimeString()}</p>
          <div className="grid2 mt">
            <button type="button" className="btn btn-secondary" onClick={() => stop('COMPLETED')}>✓ I&apos;m safe — finish</button>
            <button type="button" className="btn btn-danger" onClick={() => stop('CANCELLED')}>Cancel timer</button>
          </div>
        </section>
      )}
    </>
  );
}
