import { createContext, useContext, useEffect, useState } from 'react';
import { api, syncQueue } from './api.js';

const AuthContext = createContext(null);

function loadStoredUser() {
  try { return JSON.parse(localStorage.getItem('shieldher:auth') || 'null'); }
  catch { return null; }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadStoredUser()?.user || null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Validate the stored session against the Java backend once on load.
    (async () => {
      try {
        if (loadStoredUser()?.token) {
          const me = await api.me();
          setUser(me);
          localStorage.setItem('shieldher:auth', JSON.stringify({ token: loadStoredUser().token, user: me }));
          await syncQueue();
        }
      } catch {
        // Offline: keep the locally stored user so SOS/contacts still work.
        // A 401 means the token is invalid/expired.
        // (api errors carry .status when the server responded)
        if (!navigator.onLine) { /* keep user */ }
        else {
          try { await api.me(); } catch (e) { if (e && e.status === 401) logout(); }
        }
      } finally { setChecking(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function persist(token, userData) {
    localStorage.setItem('shieldher:auth', JSON.stringify({ token, user: userData }));
    setUser(userData);
    syncQueue().catch(() => {});
  }

  async function login(email, password) {
    const res = await api.login({ email, password });
    persist(res.token, res.user);
    return res.user;
  }

  async function register(name, email, password) {
    const res = await api.register({ name, email, password });
    persist(res.token, res.user);
    return res.user;
  }

  function logout() {
    localStorage.removeItem('shieldher:auth');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, checking, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
