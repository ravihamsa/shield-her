import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, queueAction, syncQueue } from '../lib/api.js';
import { dbDelete, dbGetAll, dbPut } from '../lib/localDb.js';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'SOS', label: 'SOS' },
  { value: 'VOICE_SOS', label: 'Voice SOS' },
  { value: 'TIMER', label: 'Safety timer' }
];

const TYPE_LABEL = { SOS: '🚨 SOS', VOICE_SOS: '🎙️ Voice SOS', TIMER: '⏱️ Timer' };

function statusBadge(status) {
  if (status === 'ACTIVATED' || status === 'EXPIRED') return <span className="badge">{status}</span>;
  if (status === 'COMPLETED') return <span className="badge badge-green">{status}</span>;
  if (status === 'CANCELLED') return <span className="badge badge-amber">{status}</span>;
  return <span className="badge badge-grey">{status}</span>;
}

export default function HistoryPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [selected, setSelected] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    const local = await dbGetAll('incidents');
    local.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    setIncidents(local);
    if (navigator.onLine) {
      try {
        const server = await api.listIncidents();
        const merged = [...local];
        for (const s of server) {
          const exists = merged.some((c) => c.serverId === s.id || c.id === s.id);
          if (!exists) {
            const record = { ...s, id: s.id, serverId: s.id, pending: false };
            merged.push(record);
            await dbPut('incidents', record);
          }
        }
        merged.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setIncidents(merged);
      } catch (e) {
        if (e.status === 401) setError('Your session has expired. Please log in again.');
        // Offline: local history remains available.
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(
    () => (filter === 'ALL' ? incidents : incidents.filter((i) => i.type === filter)),
    [incidents, filter]
  );

  async function handleSync() {
    setNotice('');
    const r = await syncQueue();
    if (r.unauthorized) setError('Your session has expired. Please log in again.');
    else if (r.failed) setNotice(`Still offline or unreachable — ${r.failed} item(s) remain queued.`);
    else setNotice(r.synced ? `Synced ${r.synced} queued item(s).` : 'Everything is already synced.');
    await load();
  }

  async function handleDelete(incident) {
    await dbDelete('incidents', incident.id);
    setIncidents((cs) => cs.filter((c) => c.id !== incident.id));
    if (selected?.id === incident.id) setSelected(null);
    const serverId = incident.serverId || incident.id;
    if (incident.serverId) {
      try { await api.deleteIncident(serverId); }
      catch { await queueAction('DELETE_INCIDENT', { id: serverId }, incident.id); }
    }
    setNotice('Record deleted.');
  }

  async function handleClearAll() {
    for (const i of incidents) {
      await dbDelete('incidents', i.id);
      if (i.serverId) {
        try { await api.deleteIncident(i.serverId); }
        catch { await queueAction('DELETE_INCIDENT', { id: i.serverId }, i.id); }
      }
    }
    setIncidents([]); setSelected(null); setConfirmClear(false);
    setNotice('History cleared on this device.');
  }

  return (
    <>
      <h1>🕘 Incident history</h1>
      <p className="muted">Previous SOS and safety-timer events with dates, times and statuses. Tap a record for details. New records are saved on this device first, then synced when online.</p>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-ok" role="status">{notice}</div>}

      <div className="chip-row" role="group" aria-label="Filter history by type">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className="chip"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <section className="card" aria-labelledby="history-list-heading">
        <h2 id="history-list-heading">Records ({visible.length})</h2>
        {loading && <p className="muted" role="status">Loading history…</p>}
        {!loading && visible.length === 0 && (
          <p className="muted">
            No {filter === 'ALL' ? '' : `${FILTERS.find((f) => f.value === filter).label.toLowerCase()} `}records yet.{' '}
            <Link to="/sos">Trigger an SOS</Link> or <Link to="/timer">start a safety timer</Link> and it will appear here.
          </p>
        )}
        {visible.map((i) => (
          <div className="list-row" key={i.id}>
            <button
              type="button"
              className="grow"
              style={{ background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', padding: 0, color: 'inherit' }}
              onClick={() => setSelected(selected?.id === i.id ? null : i)}
              aria-expanded={selected?.id === i.id}
              aria-label={`Details for ${i.title} at ${new Date(i.createdAt).toLocaleString()}`}
            >
              <div className="name">{TYPE_LABEL[i.type] || i.type} — {i.title}</div>
              <div className="sub">
                {new Date(i.createdAt).toLocaleString()} · {statusBadge(i.status)}
                {i.pending ? ' · waiting to sync' : ''}
              </div>
            </button>
            <button type="button" className="icon-btn" onClick={() => handleDelete(i)} aria-label={`Delete record ${i.title}`}>🗑️</button>
          </div>
        ))}

        <div className="row mt">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSync}>🔄 Sync now</button>
          {incidents.length > 0 && !confirmClear && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClear(true)}>Clear all history</button>
          )}
          {confirmClear && (
            <>
              <span role="alert">Delete all {incidents.length} records?</span>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleClearAll}>Yes, clear all</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmClear(false)}>Keep</button>
            </>
          )}
        </div>
      </section>

      {selected && (
        <section className="card" aria-labelledby="incident-detail-heading">
          <h2 id="incident-detail-heading">Incident details</h2>
          <p><strong>{TYPE_LABEL[selected.type] || selected.type} — {selected.title}</strong></p>
          <dl>
            <dt className="muted">Date &amp; time</dt>
            <dd style={{ margin: '0 0 .6rem' }}>{new Date(selected.createdAt).toLocaleString()}</dd>
            <dt className="muted">Status</dt>
            <dd style={{ margin: '0 0 .6rem' }}>{statusBadge(selected.status)}{selected.pending ? ' (saved on device, waiting to sync)' : ''}</dd>
            {selected.latitude != null && (
              <>
                <dt className="muted">Location</dt>
                <dd style={{ margin: '0 0 .6rem' }}>
                  {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}{' '}
                  <a href={`https://www.google.com/maps/search/?api=1&query=${selected.latitude},${selected.longitude}`} target="_blank" rel="noreferrer">Open in Maps</a>
                </dd>
              </>
            )}
            <dt className="muted">Details</dt>
            <dd style={{ margin: '0 0 .6rem' }}><pre className="message-box">{selected.details || '—'}</pre></dd>
          </dl>
          <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>Close details</button>
        </section>
      )}
    </>
  );
}
