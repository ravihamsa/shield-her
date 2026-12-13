import { dbGet, dbGetAll, dbPut, dbDelete, uid } from './localDb.js';

// Java backend base URL. Empty in dev => Vite proxy forwards /api to localhost:8080.
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function getToken() {
  try { return JSON.parse(localStorage.getItem('shieldher:auth') || 'null')?.token || null; }
  catch { return null; }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/api/health', { auth: false }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => request('/api/auth/me'),

  listContacts: () => request('/api/contacts'),
  createContact: (c) => request('/api/contacts', { method: 'POST', body: c }),
  updateContact: (id, c) => request(`/api/contacts/${id}`, { method: 'PUT', body: c }),
  deleteContact: (id) => request(`/api/contacts/${id}`, { method: 'DELETE' }),

  triggerSos: (payload) => request('/api/sos', { method: 'POST', body: payload }),
  listSos: () => request('/api/sos'),

  createTimer: (payload) => request('/api/timers', { method: 'POST', body: payload }),
  updateTimerStatus: (id, status) => request(`/api/timers/${id}/status`, { method: 'PUT', body: { status } }),
  listTimers: () => request('/api/timers'),

  listIncidents: (type) => request(`/api/incidents${type ? `?type=${encodeURIComponent(type)}` : ''}`),
  createIncident: (payload) => request('/api/incidents', { method: 'POST', body: payload }),
  deleteIncident: (id) => request(`/api/incidents/${id}`, { method: 'DELETE' })
};

// ---------- Offline queue ----------
export async function queueAction(action, payload, localId = null) {
  const item = { id: uid(), action, payload, localId, createdAt: new Date().toISOString() };
  await dbPut('queue', item);
  return item;
}

export async function getQueue() {
  const items = await dbGetAll('queue');
  return items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

/** Replay queued actions against the Java backend. Returns {synced, failed}. */
export async function syncQueue() {
  if (!navigator.onLine || !getToken()) return { synced: 0, failed: 0, skipped: true };
  const items = await getQueue();
  let synced = 0;
  for (const item of items) {
    try {
      let serverRecord = null;
      switch (item.action) {
        case 'CREATE_CONTACT': serverRecord = await api.createContact(item.payload); break;
        case 'UPDATE_CONTACT': serverRecord = await api.updateContact(item.payload.id, item.payload); break;
        case 'DELETE_CONTACT': await api.deleteContact(item.payload.id); break;
        case 'SOS': serverRecord = await api.triggerSos(item.payload); break;
        case 'CREATE_INCIDENT': serverRecord = await api.createIncident(item.payload); break;
        case 'DELETE_INCIDENT': await api.deleteIncident(item.payload.id); break;
        case 'CREATE_TIMER': serverRecord = await api.createTimer(item.payload); break;
        case 'TIMER_STATUS': serverRecord = await api.updateTimerStatus(item.payload.id, item.payload.status); break;
        default: break;
      }
      // If a queued create produced a server record, link it back to the local record.
      if (serverRecord && item.localId) {
        const store = item.action === 'CREATE_CONTACT' ? 'contacts'
          : (item.action === 'SOS' || item.action === 'CREATE_INCIDENT') ? 'incidents' : null;
        if (store) {
          const local = await dbGet(store, item.localId);
          if (local) { local.serverId = serverRecord.id; local.pending = false; await dbPut(store, local); }
        }
      }
      await dbDelete('queue', item.id);
      synced++;
    } catch (e) {
      if (e.status === 401) return { synced, failed: items.length - synced, unauthorized: true };
      // 404 on delete/update of an already-gone record: drop it rather than retry forever.
      if (e.status === 404) { await dbDelete('queue', item.id); synced++; continue; }
      return { synced, failed: items.length - synced };
    }
  }
  return { synced, failed: 0 };
}
