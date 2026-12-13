// Tiny IndexedDB wrapper (feature 6: offline storage, feature 7: local-first privacy).
// Stores: contacts, incidents, queue (actions waiting to sync), meta (timer, settings).
// Falls back to localStorage if IndexedDB is unavailable (private mode, very old browsers).

const DB_NAME = 'shield-her';
const DB_VERSION = 1;
const STORES = ['contacts', 'incidents', 'queue', 'meta'];

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      STORES.forEach((s) => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => { dbPromise = null; throw e; });
  return dbPromise;
}

function lsKey(store, id) { return `shieldher:${store}:${id}`; }

function lsGetAll(store) {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(`shieldher:${store}:`)) {
      try { out.push(JSON.parse(localStorage.getItem(k))); } catch { /* ignore corrupt */ }
    }
  }
  return out;
}

function tx(store, mode, fn) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req && req.result !== undefined ? req.result : true);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

export async function dbGetAll(store) {
  try { return (await tx(store, 'readonly', (s) => s.getAll())) || []; }
  catch { return lsGetAll(store); }
}

export async function dbGet(store, id) {
  try { return await tx(store, 'readonly', (s) => s.get(id)); }
  catch { try { return JSON.parse(localStorage.getItem(lsKey(store, id))); } catch { return undefined; } }
}

export async function dbPut(store, value) {
  try { await tx(store, 'readwrite', (s) => s.put(value)); }
  catch { try { localStorage.setItem(lsKey(store, value.id), JSON.stringify(value)); } catch { /* storage full/blocked */ } }
  return value;
}

export async function dbDelete(store, id) {
  try { await tx(store, 'readwrite', (s) => s.delete(id)); } catch { /* ignore */ }
  try { localStorage.removeItem(lsKey(store, id)); } catch { /* ignore */ }
}

export async function dbClear(store) {
  try { await tx(store, 'readwrite', (s) => s.clear()); } catch { /* ignore */ }
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(`shieldher:${store}:`))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
}

export async function dbClearAll() {
  for (const s of STORES) await dbClear(s);
  try { localStorage.removeItem('shieldher:auth'); localStorage.removeItem('shieldher:timer'); } catch { /* ignore */ }
}

// --- Convenience local meta (settings like voice trigger, discreet mode) ---
export async function getMeta(id, fallback = null) {
  const row = await dbGet('meta', id);
  return row ? row.value : fallback;
}
export async function putMeta(id, value) {
  return dbPut('meta', { id, value });
}
