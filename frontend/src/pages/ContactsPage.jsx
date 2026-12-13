import { useState } from 'react';
import { useContacts } from '../lib/useContacts.js';
import { smsHref } from '../lib/sos.js';

const EMPTY = { name: '', phone: '', relationship: '', notes: '' };

export default function ContactsPage() {
  const { contacts, loading, error, offline, save, remove } = useContacts();
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  function set(field, value) { setForm((f) => ({ ...f, [field]: value })); }

  async function submit(e) {
    e.preventDefault();
    setFormError(''); setNotice('');
    if (!form.name.trim()) return setFormError('Please enter the contact’s name.');
    if (!form.phone.trim() || form.phone.replace(/[^\d+]/g, '').length < 7)
      return setFormError('Please enter a valid phone number (including country code if possible).');
    setBusy(true);
    try {
      await save({ name: form.name.trim(), phone: form.phone.trim(), relationship: form.relationship.trim() || null, notes: form.notes.trim() || null }, editing);
      setNotice(editing ? 'Contact updated.' : 'Contact saved on this device' + (offline ? ' — will sync when online.' : '.'));
      setForm(EMPTY); setEditing(null);
    } catch (err) {
      setFormError(err.message || 'Could not save contact.');
    } finally { setBusy(false); }
  }

  function startEdit(c) {
    setEditing(c);
    setForm({ name: c.name, phone: c.phone, relationship: c.relationship || '', notes: c.notes || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function doRemove(c) {
    await remove(c);
    setConfirmDeleteId(null);
    setNotice(`Deleted ${c.name}.`);
    if (editing?.id === c.id) { setEditing(null); setForm(EMPTY); }
  }

  return (
    <>
      <h1>👥 Emergency contacts</h1>
      <p className="muted">Trusted people who can be addressed in your SOS message. Contacts are stored on this device first (IndexedDB) and synced to your account when online.</p>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {formError && <div className="alert alert-error" role="alert">{formError}</div>}
      {notice && <div className="alert alert-ok" role="status">{notice}</div>}
      {offline && <div className="alert alert-warn" role="status">Offline — changes are saved locally and queued for sync.</div>}

      <section className="card" aria-labelledby="contact-form-heading">
        <h2 id="contact-form-heading">{editing ? `Edit ${editing.name}` : 'Add a trusted contact'}</h2>
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="c-name">Name *</label>
            <input id="c-name" value={form.name} onChange={(e) => set('name', e.target.value)} required autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="c-phone">Phone *</label>
            <input id="c-phone" type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} required autoComplete="tel" placeholder="+1 555 123 4567" />
          </div>
          <div className="field">
            <label htmlFor="c-rel">Relationship</label>
            <input id="c-rel" value={form.relationship} onChange={(e) => set('relationship', e.target.value)} placeholder="e.g. Sister, neighbour, partner" />
          </div>
          <div className="field">
            <label htmlFor="c-notes">Notes (optional)</label>
            <textarea id="c-notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Anything helpful in an emergency" />
          </div>
          <div className="row">
            <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add contact'}</button>
            {editing && (
              <button type="button" className="btn btn-secondary" onClick={() => { setEditing(null); setForm(EMPTY); }}>Cancel edit</button>
            )}
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="contact-list-heading">
        <h2 id="contact-list-heading">Saved contacts ({contacts.length})</h2>
        {loading && <p className="muted" role="status">Loading contacts…</p>}
        {!loading && contacts.length === 0 && (
          <p className="muted">No contacts yet. Add at least one trusted person above — they&apos;ll appear here and in your SOS screen.</p>
        )}
        {contacts.map((c) => (
          <div className="list-row" key={c.id}>
            <div className="grow">
              <div className="name">
                {c.name}{' '}
                {c.pending && <span className="badge badge-amber">waiting to sync</span>}
              </div>
              <div className="sub">
                {c.phone}{c.relationship ? ` · ${c.relationship}` : ''}{c.notes ? ` · ${c.notes}` : ''}
              </div>
              {confirmDeleteId === c.id && (
                <div className="row mt" role="alert">
                  <span>Delete {c.name}?</span>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => doRemove(c)}>Yes, delete</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDeleteId(null)}>Keep</button>
                </div>
              )}
            </div>
            <a className="icon-btn" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${c.name}`}>📞</a>
            <a className="icon-btn" href={smsHref([c.phone.replace(/[^\d+]/g, '')], 'Hi, this is a test message from SHIELD HER.')} aria-label={`Text ${c.name}`}>💬</a>
            <button type="button" className="icon-btn" onClick={() => startEdit(c)} aria-label={`Edit ${c.name}`}>✏️</button>
            <button type="button" className="icon-btn" onClick={() => setConfirmDeleteId(confirmDeleteId === c.id ? null : c.id)} aria-label={`Delete ${c.name}`} aria-expanded={confirmDeleteId === c.id}>🗑️</button>
          </div>
        ))}
      </section>
    </>
  );
}
