# SHIELD HER

Personal-safety web app built from `features.txt`: **Java (Spring Boot) backend + React (Vite PWA) frontend + Supabase (Postgres)**.

## Feature map (`features.txt` → implementation)

| # | Feature | Where |
|---|---------|-------|
| 1 | Emergency SOS — confirm/cancel before activation, location with permission, generated message + maps link, opens SMS/Share, incident recorded locally first, honest status/error states | `frontend/src/pages/SosPage.jsx`, `DashboardPage.jsx`, `components/SosComponents.jsx`, `lib/sos.js`, `lib/useSosFlow.js`; `POST /api/sos` |
| 2 | Emergency contacts — add/edit/delete, stored on device (IndexedDB) + synced, used in SOS | `ContactsPage.jsx`, `lib/useContacts.js`; `GET/POST/PUT/DELETE /api/contacts` |
| 3 | Safety timer — countdown, cancel/“I’m safe”, expiry alert (sound/vibration/notification), persists across refresh via stored `endsAt`, background-limitation warning shown | `TimerPage.jsx`; `POST /api/timers`, `PUT /api/timers/{id}/status` |
| 4 | Voice SOS — `SpeechRecognition` where supported, configurable trigger phrase (default `shield her sos`), mic/listening status, permission/error handling, manual SOS alternative always available | `VoicePage.jsx` |
| 5 | Incident history — SOS + timer events with dates/times/statuses, detail view, per-record delete, filter by type | `HistoryPage.jsx`; `GET/POST/DELETE /api/incidents` |
| 6 | Offline — installable PWA (`vite-plugin-pwa` manifest + service worker), IndexedDB local store, offline action queue replayed on reconnect | `vite.config.js`, `lib/localDb.js`, `lib/api.js` (`syncQueue`) |
| 7 | Privacy & security — local-first storage, BCrypt passwords, JWT sessions, clear permission requests, user deletes own data, **no false “delivered” claims** | Backend `security/`, Settings page export/clear |
| 8 | UX/accessibility — mobile-first responsive, large targets, ARIA labels/live regions, loading/error/success states, discreet mode + Quick Exit | `index.css`, `Layout.jsx`, Settings |

## Architecture

```
React PWA (Vite, port 5173)
  ├─ IndexedDB (contacts/incidents/queue) ── offline source of truth on device
  ├─ Java REST API  ──►  Spring Boot (port 8080)  ──►  Supabase Postgres
  └─ @supabase/supabase-js client (when VITE_SUPABASE_* set)
```

- **Database:** Supabase-hosted Postgres. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor (tables `app_users`, `emergency_contacts`, `sos_incidents`, `safety_timers`, `incident_events` + RLS). The backend connects via JDBC — Supabase’s dashboard URL is `postgresql://…`, convert to `jdbc:postgresql://db.<ref>.supabase.co:5432/postgres`.
- **No credentials?** The backend falls back to in-memory H2 and the frontend proxies `/api` to `localhost:8080`, so the full app runs locally with zero cloud setup (H2 data resets on restart). Settings shows live connection status for backend + Supabase.

## Run locally

Prereqs: Java 17+, Node 18+, Maven 3.9+.

```bash
# 1) Backend (terminal 1)
cd backend && mvn spring-boot:run          # http://localhost:8080/api/health

# 2) Frontend (terminal 2)
cd frontend && npm install && npm run dev  # http://localhost:5173
```

Then register an account, add a trusted contact, and try SOS / timer / voice.

### With Supabase

1. Create a project at supabase.com → SQL Editor → run `supabase/schema.sql`.
2. Copy [.env.example](.env.example) values into your shell / `backend` env and `frontend/.env.local`:

```bash
export SUPABASE_DB_URL=jdbc:postgresql://db.<ref>.supabase.co:5432/postgres
export SUPABASE_DB_USERNAME=postgres
export SUPABASE_DB_PASSWORD=<db password>
export SUPABASE_URL=https://<ref>.supabase.co
export JWT_SECRET=<long random secret>
# frontend/.env.local:
# VITE_SUPABASE_URL=https://<ref>.supabase.co
# VITE_SUPABASE_ANON_KEY=<anon key>
```

### Docker

```bash
docker compose up --build   # frontend http://localhost:5173, backend http://localhost:8080
```

## API (all under `/api`, Bearer JWT except register/login/health)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/auth/register`, `/auth/login` | Create account / log in → `{token, user}` |
| GET | `/auth/me` | Current user |
| GET/POST/PUT/DELETE | `/contacts`, `/contacts/{id}` | Emergency contacts (own only) |
| POST/GET | `/sos` | Record an SOS incident (+ history event) |
| GET/POST, PUT `/{id}/status`, DELETE `/{id}` | `/timers` | Safety timers |
| GET/POST, GET/DELETE `/{id}` | `/incidents` | Unified history (SOS / VOICE_SOS / TIMER) |
| GET | `/health` | `{status, database, supabaseConfigured, …}` |

## Verify

```bash
cd backend && mvn test        # health + register→contact→SOS + 401 checks
cd frontend && npm run build  # production PWA build (dist/ + sw.js + manifest.webmanifest)
```

## Honest limitations

- SOS “send” opens the phone’s SMS/Share UI — the app cannot guarantee delivery and says so.
- Safety-timer expiry alerts need the page/browser open; background throttling is warned about in-app.
- Voice SOS needs a supported browser (Chrome/Edge) while the tab is open; manual SOS always works.
- Timer expiry records history locally — it does **not** auto-message contacts.
