import { api, queueAction } from './api.js';
import { dbPut, uid } from './localDb.js';

/** Capture current location. Resolves {latitude, longitude, accuracyMeters} or
 *  {error} — never rejects, so SOS still works when permission is denied. */
export function getCurrentPosition({ timeout = 8000 } = {}) {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      resolve({ error: 'Location is not supported on this device/browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracyMeters: pos.coords.accuracy != null ? Math.round(pos.coords.accuracy) : null
      }),
      (err) => resolve({ error: err.message || 'Location permission was denied.' }),
      { enableHighAccuracy: true, timeout, maximumAge: 0 }
    );
  });
}

export function buildSosMessage({ userName, coords, contacts = [] }) {
  const lines = ['SHIELD HER SOS', ''];
  lines.push(`${userName || 'A SHIELD HER user'} may need help. Please contact them urgently.`);
  if (coords && coords.latitude != null) {
    lines.push('');
    lines.push(`Location: https://www.google.com/maps/search/?api=1&query=${coords.latitude},${coords.longitude}`);
    lines.push(`Coordinates: ${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`);
    if (coords.accuracyMeters != null) lines.push(`GPS accuracy: ±${coords.accuracyMeters} m`);
  } else {
    lines.push('');
    lines.push('Location: unavailable (permission denied or no GPS fix).');
  }
  if (contacts.length) {
    lines.push('');
    lines.push('Emergency contacts: ' + contacts.map((c) => `${c.name} (${c.phone})`).join(', '));
  }
  lines.push('');
  lines.push(`Sent ${new Date().toLocaleString()} via SHIELD HER.`);
  return lines.join('\n');
}

/**
 * Record an SOS incident locally first (IndexedDB), then try the backend.
 * If offline/failed, queue it for later sync. Returns the local incident.
 * IMPORTANT honesty rule (feature 7): this records that the user *prepared*
 * an SOS. It never claims an SMS was delivered — delivery depends on the
 * phone/SMS app the user then opens.
 */
export async function recordSos({ userName, coords, message, source = 'BUTTON', channel = 'SMS_OR_SHARE', contacts = [] }) {
  const type = source === 'VOICE' ? 'VOICE_SOS' : 'SOS';
  const incident = {
    id: uid(),
    type,
    title: source === 'VOICE' ? 'Voice SOS activated' : 'SOS activated',
    details: message,
    status: 'ACTIVATED',
    latitude: coords?.latitude ?? null,
    longitude: coords?.longitude ?? null,
    createdAt: new Date().toISOString(),
    pending: true,
    source
  };
  await dbPut('incidents', incident);

  const payload = {
    latitude: coords?.latitude ?? null,
    longitude: coords?.longitude ?? null,
    accuracyMeters: coords?.accuracyMeters ?? null,
    message,
    status: 'ACTIVATED',
    channel,
    source
  };
  try {
    const saved = await api.triggerSos(payload);
    incident.serverId = saved.id;
    incident.pending = false;
    await dbPut('incidents', incident);
  } catch {
    await queueAction('SOS', payload, incident.id);
  }
  return incident;
}

/** Record a generic history event (timer expiry/cancel, etc.). */
export async function recordIncident({ type, title, details, status = 'RECORDED', latitude = null, longitude = null }) {
  const incident = {
    id: uid(), type, title, details, status, latitude, longitude,
    createdAt: new Date().toISOString(), pending: true
  };
  await dbPut('incidents', incident);
  try {
    const saved = await api.createIncident({ type, title, details, status, latitude, longitude });
    incident.serverId = saved.id; incident.pending = false;
    await dbPut('incidents', incident);
  } catch {
    await queueAction('CREATE_INCIDENT', { type, title, details, status, latitude, longitude }, incident.id);
  }
  return incident;
}

export function smsHref(phoneNumbers, message) {
  const numbers = (phoneNumbers || []).join(',');
  const sep = numbers ? `:${numbers}` : ':';
  // `sms:number?&body=` works on iOS+Android; `sms:number?body=` fallback handled by OS.
  return numbers ? `sms:${numbers}?&body=${encodeURIComponent(message)}` : `sms:${sep}?&body=${encodeURIComponent(message)}`;
}

export async function shareSosMessage(message) {
  if (navigator.share) {
    try { await navigator.share({ title: 'SHIELD HER SOS', text: message }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  return 'unsupported';
}
