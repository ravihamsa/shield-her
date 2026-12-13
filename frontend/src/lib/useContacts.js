import { useCallback, useEffect, useState } from 'react';
import { api, queueAction, syncQueue } from './api.js';
import { dbDelete, dbGetAll, dbPut, uid } from './localDb.js';

/**
 * Local-first contacts (IndexedDB is always updated first, feature 2+6) with
 * best-effort sync to the Java backend / Supabase Postgres. Works offline:
 * creates/updates/deletes are queued and replayed by syncQueue().
 */
export function useContacts() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(!navigator.onLine);

  const reloadLocal = useCallback(async () => {
    const local = await dbGetAll('contacts');
    local.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    setContacts(local);
    return local;
  }, []);

  const refresh = useCallback(async () => {
    setError('');
    const local = await reloadLocal();
    if (!navigator.onLine) { setLoading(false); return; }
    try {
      const server = await api.listContacts();
      const merged = [...local];
      for (const s of server) {
        const idx = merged.findIndex((c) => c.serverId === s.id || c.id === s.id);
        const record = { ...s, id: idx >= 0 ? merged[idx].id : s.id, serverId: s.id, pending: false };
        if (idx >= 0) merged[idx] = { ...merged[idx], ...record, id: merged[idx].id };
        else merged.push(record);
      }
      // Persist merged server records locally (server is source of truth for synced rows)
      for (const s of server) {
        const existing = merged.find((c) => c.serverId === s.id);
        if (existing) await dbPut('contacts', existing);
      }
      merged.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setContacts(merged);
      await syncQueue();
      await reloadLocal();
    } catch (e) {
      if (e.status === 401) setError('Your session has expired. Please log in again.');
      // Offline / network error: local copy stays available (feature 6).
    } finally { setLoading(false); }
  }, [reloadLocal]);

  useEffect(() => {
    refresh();
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [refresh]);

  async function save(data, editing) {
    setError('');
    if (editing) {
      const updated = { ...editing, ...data };
      await dbPut('contacts', updated);
      setContacts((cs) => cs.map((c) => (c.id === editing.id ? updated : c)));
      const serverId = editing.serverId || editing.id;
      if (navigator.onLine && editing.serverId) {
        try { await api.updateContact(serverId, data); return updated; }
        catch { await queueAction('UPDATE_CONTACT', { id: serverId, ...data }, editing.id); return updated; }
      }
      if (editing.pending && !editing.serverId) {
        // Still only queued as a create by syncQueue using the local record payload at queue time;
        // queue a fresh create snapshot is complex, so update local and let sync re-read is not
        // available. Simplest correct path: queue an update only if we have a server id,
        // otherwise the original CREATE_CONTACT queue item payload is stale but syncQueue
        // for CREATE_CONTACT uses its stored payload. To avoid stale data, delete old queue
        // creates for this contact and queue a new one.
        const q = await dbGetAll('queue');
        for (const item of q) {
          if (item.action === 'CREATE_CONTACT' && item.localId === editing.id) await dbDelete('queue', item.id);
        }
        await queueAction('CREATE_CONTACT', data, editing.id);
        return updated;
      }
      await queueAction('UPDATE_CONTACT', { id: serverId, ...data }, editing.id);
      return updated;
    }
    const record = { id: uid(), ...data, createdAt: new Date().toISOString(), pending: true };
    await dbPut('contacts', record);
    setContacts((cs) => [...cs, record]);
    try {
      const saved = await api.createContact(data);
      record.serverId = saved.id; record.pending = false;
      await dbPut('contacts', record);
      setContacts((cs) => cs.map((c) => (c.id === record.id ? record : c)));
    } catch {
      await queueAction('CREATE_CONTACT', data, record.id);
    }
    return record;
  }

  async function remove(contact) {
    await dbDelete('contacts', contact.id);
    setContacts((cs) => cs.filter((c) => c.id !== contact.id));
    const serverId = contact.serverId || contact.id;
    if (contact.serverId && navigator.onLine) {
      try { await api.deleteContact(serverId); return; }
      catch { await queueAction('DELETE_CONTACT', { id: serverId }, contact.id); return; }
    }
    if (contact.pending) {
      const q = await dbGetAll('queue');
      for (const item of q) {
        if ((item.action === 'CREATE_CONTACT' || item.action === 'UPDATE_CONTACT') && item.localId === contact.id) await dbDelete('queue', item.id);
      }
      return;
    }
    await queueAction('DELETE_CONTACT', { id: serverId }, contact.id);
  }

  return { contacts, loading, error, offline, refresh, save, remove };
}
