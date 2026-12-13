import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { syncQueue } from '../lib/api.js';

const NAV = [
  { to: '/', label: 'Home', icon: '🏠', end: true },
  { to: '/sos', label: 'SOS', icon: '🚨' },
  { to: '/contacts', label: 'Contacts', icon: '👥' },
  { to: '/timer', label: 'Timer', icon: '⏱️' },
  { to: '/voice', label: 'Voice', icon: '🎙️' },
  { to: '/history', label: 'History', icon: '🕘' },
  { to: '/settings', label: 'Settings', icon: '⚙️' }
];

export function isDiscreet() {
  return localStorage.getItem('shieldher:discreet') === '1';
}
export function setDiscreet(v) {
  localStorage.setItem('shieldher:discreet', v ? '1' : '0');
  document.body.classList.toggle('discreet', v);
  window.dispatchEvent(new CustomEvent('shieldher:discreet', { detail: v }));
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [online, setOnline] = useState(navigator.onLine);
  const [discreet, setDiscreetState] = useState(isDiscreet());

  useEffect(() => {
    document.body.classList.toggle('discreet', isDiscreet());
    const on = () => { setOnline(true); syncQueue().catch(() => {}); };
    const off = () => setOnline(false);
    const onDiscreet = (e) => setDiscreetState(e.detail);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('shieldher:discreet', onDiscreet);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('shieldher:discreet', onDiscreet);
    };
  }, []);

  function quickExit() {
    // Immediate escape to a neutral site (feature 8: discreet options).
    window.location.replace('https://www.google.com');
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <>
      <header className="topbar">
        <span className="brand" aria-label={discreet ? 'Notes' : 'SHIELD HER'}>
          🛡️ {discreet ? 'Notes' : 'SHIELD HER'}
        </span>
        <span className="spacer" />
        <nav className="bottomnav" aria-label="Main navigation">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ico" aria-hidden="true">{n.icon}</span>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={() => setDiscreet(!discreet)} aria-pressed={discreet} aria-label="Toggle discreet mode">
          {discreet ? '👁️‍🗨️' : '🙈'}
        </button>
        <button type="button" onClick={quickExit} aria-label="Quick exit to Google">Quick exit</button>
        <button type="button" onClick={handleLogout} aria-label={`Log out ${user?.email || ''}`}>Logout</button>
      </header>

      {!online && (
        <div className="offline-bar" role="status">
          You&apos;re offline — SOS, contacts, timer and history still work on this device, and changes will sync when you&apos;re back online.
        </div>
      )}

      <main className="layout">
        <Outlet />
      </main>
    </>
  );
}
