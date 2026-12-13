import { useEffect, useState } from 'react';
import { shareSosMessage, smsHref } from '../lib/sos.js';

/** Confirmation dialog with countdown before activation (feature 1). */
export function SosConfirmModal({ onConfirm, onCancel, seconds = 10 }) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(t); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sos-confirm-title">
      <div className="modal">
        <h2 id="sos-confirm-title">Send SOS?</h2>
        <p>Your location will be captured and an emergency message prepared for your trusted contacts.</p>
        <p className="muted">
          {left > 0
            ? <>Activation is available now. This dialog can be cancelled at any time.</>
            : <>Still ready when you are — take your time.</>}
        </p>
        <div className="grid2 mt">
          <button type="button" className="btn btn-secondary" onClick={onCancel} autoFocus>
            Cancel — I&apos;m OK
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            Yes, activate SOS
          </button>
        </div>
      </div>
    </div>
  );
}

/** Result panel after activation: honest status + ways to actually send. */
export function SosResultPanel({ message, coords, contacts = [], error }) {
  const [shareStatus, setShareStatus] = useState('');
  const [copied, setCopied] = useState(false);
  const phones = contacts.map((c) => c.phone.replace(/[^\d+]/g, '')).filter(Boolean);

  async function doShare() {
    const r = await shareSosMessage(message);
    if (r === 'unsupported') setShareStatus('Sharing is not supported in this browser — use SMS or copy the message below.');
    else if (r === 'cancelled') setShareStatus('Sharing was cancelled. The message is still ready below.');
    else setShareStatus('Share sheet opened.');
  }

  async function doCopy() {
    try { await navigator.clipboard.writeText(message); setCopied(true); }
    catch { setCopied(false); setShareStatus('Copy failed — select the message text below manually.'); }
  }

  return (
    <section className="card" aria-live="polite">
      <h2>🚨 SOS activated</h2>
      {error && <div className="alert alert-warn" role="alert">{error}</div>}
      <div className="alert alert-info">
        Your SOS is recorded on this device{coords ? ' with your location' : ''}.
        <strong> This app has not confirmed delivery.</strong> Tap SMS / Share below to actually send it —
        your phone&apos;s messaging app will handle sending.
      </div>
      <pre className="message-box">{message}</pre>

      <div className="row mt">
        <a
          className="btn btn-danger"
          href={smsHref(phones, message)}
          aria-label={phones.length ? `Open SMS to ${contacts.map((c) => c.name).join(', ')}` : 'Open SMS app with SOS message'}
        >
          💬 Send via SMS{contacts.length ? ` (${contacts.length} contact${contacts.length > 1 ? 's' : ''})` : ''}
        </a>
        <button type="button" className="btn" onClick={doShare}>📤 Share…</button>
        <button type="button" className="btn btn-secondary" onClick={doCopy} aria-pressed={copied}>
          {copied ? '✓ Copied' : 'Copy message'}
        </button>
        {contacts[0] && (
          <a className="btn btn-secondary" href={`tel:${contacts[0].phone.replace(/[^\d+]/g, '')}`}>
            📞 Call {contacts[0].name}
          </a>
        )}
      </div>
      {shareStatus && <p className="muted mt" role="status">{shareStatus}</p>}
      {contacts.length === 0 && (
        <p className="alert alert-warn mt">
          You have no emergency contacts yet. Add trusted contacts so one tap can address the SMS to them —
          otherwise your phone&apos;s SMS app will open with no recipient.
        </p>
      )}
    </section>
  );
}

export function SosBigButton({ onClick, label = 'SOS' }) {
  return (
    <div className="center">
      <button
        type="button"
        className="sos-button"
        onClick={onClick}
        aria-label="Emergency SOS. Press to start SOS activation."
      >
        {label}
      </button>
      <p className="muted mt">Press the button, then confirm. You can cancel before activation.</p>
    </div>
  );
}
