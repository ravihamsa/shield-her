import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useContacts } from '../lib/useContacts.js';
import { useSosFlow } from '../lib/useSosFlow.js';
import { SosConfirmModal, SosResultPanel } from '../components/SosComponents.jsx';
import { getMeta, putMeta } from '../lib/localDb.js';

const DEFAULT_TRIGGER = 'shield her sos';
const SpeechRecognition = typeof window !== 'undefined'
  ? (window.SpeechRecognition || window.webkitSpeechRecognition)
  : null;

function normalize(s) { return (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }

export default function VoicePage() {
  const { user } = useAuth();
  const { contacts } = useContacts();
  const sos = useSosFlow({ userName: user?.name, contacts, source: 'VOICE' });

  const [trigger, setTrigger] = useState(DEFAULT_TRIGGER);
  const [triggerDraft, setTriggerDraft] = useState(DEFAULT_TRIGGER);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [notice, setNotice] = useState('');
  const recognitionRef = useRef(null);
  const triggeredRef = useRef(false);

  useEffect(() => {
    getMeta('voiceTrigger', DEFAULT_TRIGGER).then((v) => { setTrigger(v); setTriggerDraft(v); });
    return () => { try { recognitionRef.current?.abort(); } catch { /* ignore */ } };
  }, []);

  async function saveTrigger() {
    const v = normalize(triggerDraft);
    if (v.length < 3) { setVoiceError('Trigger phrase needs at least 3 characters.'); return; }
    setTrigger(v);
    await putMeta('voiceTrigger', v);
    setVoiceError('');
    setNotice(`Voice trigger saved: “${v}”.`);
  }

  function stopListening() {
    try { recognitionRef.current?.stop(); } catch { /* ignore */ }
    setListening(false);
  }

  function startListening() {
    setVoiceError(''); setNotice(''); triggeredRef.current = false;
    if (!SpeechRecognition) { setVoiceError('Voice recognition is not supported in this browser.'); return; }
    if (recognitionRef.current) { try { recognitionRef.current.abort(); } catch { /* ignore */ } }

    const rec = new SpeechRecognition();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    recognitionRef.current = rec;

    rec.onstart = () => setListening(true);
    rec.onend = () => { setListening(false); };
    rec.onerror = (e) => {
      setListening(false);
      const msgs = {
        'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser site settings, then try again — or use the manual SOS button below.',
        'audio-capture': 'No microphone was found. Check your device, or use the manual SOS button below.',
        'no-speech': 'No speech was heard. Try again closer to the microphone.',
        'network': 'Voice recognition needs an internet connection in most browsers. Check your connection, or use the manual SOS button.',
        'aborted': ''
      };
      setVoiceError(msgs[e.error] || `Voice recognition error: ${e.error}. You can use the manual SOS button below.`);
    };
    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        interim += event.results[i][0].transcript;
      }
      const heardText = normalize(interim);
      if (heardText) setHeard(heardText);
      if (!triggeredRef.current && heardText && normalize(trigger) && heardText.includes(normalize(trigger))) {
        triggeredRef.current = true;
        stopListening();
        // The spoken phrase is the user's intent — activate immediately (no extra tap).
        sos.confirmActivation('VOICE');
      }
    };

    try {
      rec.start();
    } catch (e) {
      setVoiceError('Could not start voice recognition: ' + (e.message || String(e)));
    }
  }

  const supported = Boolean(SpeechRecognition);

  return (
    <>
      <h1>🎙️ Voice SOS</h1>
      <p className="muted">
        While this page is open, SHIELD HER can listen for your trigger phrase on supported browsers
        (Chrome/Edge on most platforms). When it hears the phrase, SOS activates immediately.
      </p>

      {sos.phase === 'ready' ? (
        <>
          <SosResultPanel message={sos.message} coords={sos.coords} contacts={contacts} error={sos.error} />
          <button type="button" className="btn btn-secondary" onClick={sos.reset}>Reset voice SOS</button>
        </>
      ) : (
        <>
          <section className="card center" aria-labelledby="voice-status-heading">
            <h2 id="voice-status-heading">Listening status</h2>
            <p role="status" aria-live="polite">
              <span className={`mic-dot ${listening ? 'on' : ''}`} aria-hidden="true" />{' '}
              <strong>{listening ? 'Listening…' : 'Not listening'}</strong>
            </p>
            {listening && (
              <p className="muted">Say: <strong>“{trigger}”</strong>{heard ? <><br />Heard: “{heard}”</> : null}</p>
            )}
            {voiceError && <div className="alert alert-error" role="alert">{voiceError}</div>}
            {notice && <div className="alert alert-ok" role="status">{notice}</div>}
            {!supported && (
              <div className="alert alert-warn" role="note">
                Voice recognition isn&apos;t supported in this browser (try Chrome or Edge).
                The manual SOS option below works everywhere.
              </div>
            )}
            {sos.phase === 'locating' && <p role="status" aria-live="polite"><strong>Trigger heard — getting your location and preparing SOS…</strong></p>}
            <div className="row mt" style={{ justifyContent: 'center' }}>
              {!listening ? (
                <button type="button" className="btn btn-danger" onClick={startListening} disabled={!supported}>
                  🎙️ Start listening
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={stopListening}>Stop listening</button>
              )}
              <button type="button" className="btn" onClick={sos.requestActivation}>
                🚨 Manual SOS (alternative)
              </button>
            </div>
            <p className="muted small mt">
              Microphone permission is asked by your browser when you tap “Start listening”. Nothing is
              recorded or sent by SHIELD HER itself — speech processing is handled by your browser.
            </p>
          </section>

          <section className="card" aria-labelledby="trigger-heading">
            <h2 id="trigger-heading">Voice trigger phrase</h2>
            <div className="field">
              <label htmlFor="voice-trigger">Trigger phrase (say this exactly)</label>
              <input
                id="voice-trigger"
                value={triggerDraft}
                onChange={(e) => setTriggerDraft(e.target.value)}
                placeholder={DEFAULT_TRIGGER}
              />
            </div>
            <button type="button" className="btn btn-secondary" onClick={saveTrigger}>Save trigger</button>
            <p className="muted small mt">Default: “{DEFAULT_TRIGGER}”. Choose something unlikely to be said in normal conversation.</p>
          </section>

          <p className="muted">
            Prefer tapping? <Link to="/sos">Open the SOS page</Link> — the big SOS button is the manual alternative to voice.
          </p>
        </>
      )}

      {sos.phase === 'confirming' && (
        <SosConfirmModal onCancel={sos.cancel} onConfirm={() => sos.confirmActivation('VOICE')} />
      )}
    </>
  );
}
