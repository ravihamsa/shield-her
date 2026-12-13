import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useContacts } from '../lib/useContacts.js';
import { useSosFlow } from '../lib/useSosFlow.js';
import { SosBigButton, SosConfirmModal, SosResultPanel } from '../components/SosComponents.jsx';

export default function SosPage() {
  const { user } = useAuth();
  const { contacts, loading } = useContacts();
  const sos = useSosFlow({ userName: user?.name, contacts, source: 'BUTTON' });

  return (
    <>
      <h1>🚨 Emergency SOS</h1>
      <p className="muted">
        1) Press SOS and confirm (you can cancel). 2) Your location is captured with your permission.
        3) A message with a maps link is prepared. 4) Open SMS or Share to actually send it —
        SHIELD HER never claims a message was delivered when it wasn&apos;t.
      </p>

      <section className="card center">
        {sos.phase === 'idle' && <SosBigButton onClick={sos.requestActivation} />}
        {sos.phase === 'locating' && <p role="status" aria-live="polite"><strong>Getting your location…</strong></p>}
        {sos.phase === 'ready' && (
          <>
            <SosResultPanel message={sos.message} coords={sos.coords} contacts={contacts} error={sos.error} />
            <button type="button" className="btn btn-secondary mt" onClick={sos.reset}>Reset SOS</button>
          </>
        )}
      </section>

      <section className="card" aria-labelledby="sos-contacts-heading">
        <h2 id="sos-contacts-heading">Who gets the SOS?</h2>
        {loading && <p className="muted">Loading contacts…</p>}
        {!loading && contacts.length === 0 && (
          <p className="muted">No emergency contacts yet. <Link to="/contacts">Add trusted contacts</Link> first so the SMS can be addressed to them.</p>
        )}
        {contacts.map((c) => (
          <div className="list-row" key={c.id}>
            <div className="grow">
              <div className="name">{c.name}</div>
              <div className="sub">{c.phone}{c.relationship ? ` · ${c.relationship}` : ''}</div>
            </div>
            <a className="icon-btn" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${c.name}`}>📞</a>
          </div>
        ))}
        <p className="muted small mt">In a real emergency, also consider calling your local emergency number directly.</p>
      </section>

      {sos.phase === 'confirming' && (
        <SosConfirmModal onCancel={sos.cancel} onConfirm={() => sos.confirmActivation('BUTTON')} />
      )}
    </>
  );
}
