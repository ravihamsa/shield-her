import { useCallback, useRef, useState } from 'react';
import { buildSosMessage, getCurrentPosition, recordSos } from './sos.js';

/**
 * SOS state machine shared by Dashboard, SOS page and Voice SOS page.
 * Phases: idle -> confirming -> locating -> ready | error
 */
export function useSosFlow({ userName = '', contacts = [], source = 'BUTTON' } = {}) {
  const [phase, setPhase] = useState('idle');
  const [coords, setCoords] = useState(null);
  const [message, setMessage] = useState('');
  const [incident, setIncident] = useState(null);
  const [error, setError] = useState('');
  const contactsRef = useRef(contacts);
  contactsRef.current = contacts;
  const userRef = useRef(userName);
  userRef.current = userName;

  const requestActivation = useCallback(() => {
    setError(''); setPhase('confirming');
  }, []);

  const cancel = useCallback(() => setPhase('idle'), []);

  const confirmActivation = useCallback(async (src = source) => {
    setPhase('locating'); setError('');
    const location = await getCurrentPosition();
    const usableCoords = location.latitude != null ? location : null;
    setCoords(usableCoords);
    const msg = buildSosMessage({ userName: userRef.current, coords: usableCoords, contacts: contactsRef.current });
    setMessage(msg);
    if (!usableCoords) {
      setError(`Location unavailable: ${location.error || 'no GPS fix'}. Your SOS message was still prepared without a location link.`);
    }
    try {
      const saved = await recordSos({
        userName: userRef.current, coords: usableCoords, message: msg,
        source: src, contacts: contactsRef.current
      });
      setIncident(saved);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    } catch (e) {
      setError('SOS was prepared but could not be saved on this device: ' + (e.message || String(e)));
    }
    setPhase('ready');
  }, [source]);

  const reset = useCallback(() => {
    setPhase('idle'); setMessage(''); setCoords(null); setIncident(null); setError('');
  }, []);

  return { phase, coords, message, incident, error, requestActivation, confirmActivation, cancel, reset, setPhase };
}
