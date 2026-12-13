import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth.jsx';
import Layout from './components/Layout.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import SosPage from './pages/SosPage.jsx';
import ContactsPage from './pages/ContactsPage.jsx';
import TimerPage from './pages/TimerPage.jsx';
import VoicePage from './pages/VoicePage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.jsx';

function Protected({ children }) {
  const { user, checking } = useAuth();
  if (checking) {
    return (
      <main className="layout center" role="status" aria-live="polite">
        <p style={{ fontSize: '2rem' }}>🛡️</p>
        <p>Checking your session…</p>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<DashboardPage />} />
        <Route path="/sos" element={<SosPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/timer" element={<TimerPage />} />
        <Route path="/voice" element={<VoicePage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
