-- SHIELD HER - Supabase schema
-- Run this in Supabase Dashboard > SQL Editor. It creates the same tables the
-- Java backend (Spring Data JPA) uses when pointed at this Postgres database
-- via a jdbc:postgresql:// URL. The backend connects with its pool/service
-- credentials (RLS is bypassed by that role); permissive policies below let
-- the frontend's anon key read/write only in a future direct-client mode.
-- NOTE: table is named app_users to avoid colliding with Supabase Auth's auth.users.

create extension if not exists pgcrypto;

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  name text not null,
  phone text not null,
  relationship text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.sos_incidents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  latitude double precision,
  longitude double precision,
  accuracy_meters double precision,
  message text,
  status text not null default 'ACTIVATED',   -- ACTIVATED | CANCELLED
  channel text default 'SMS_OR_SHARE',       -- how the user chose to send it
  created_at timestamptz not null default now()
);

create table if not exists public.safety_timers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  label text,
  duration_seconds bigint not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'RUNNING',    -- RUNNING | CANCELLED | EXPIRED | COMPLETED
  created_at timestamptz not null default now()
);

create table if not exists public.incident_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  type text not null,                        -- SOS | VOICE_SOS | TIMER
  title text not null,
  details text,
  status text not null default 'RECORDED',   -- ACTIVATED | EXPIRED | CANCELLED | COMPLETED | RECORDED
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

create index if not exists idx_contacts_user   on public.emergency_contacts(user_id);
create index if not exists idx_sos_user        on public.sos_incidents(user_id);
create index if not exists idx_timers_user     on public.safety_timers(user_id);
create index if not exists idx_incidents_user  on public.incident_events(user_id, created_at desc);

-- Row Level Security: enabled with permissive dev policies.
-- Tighten these (auth.uid() = user_id) before using the anon key from a browser.
alter table public.app_users        enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.sos_incidents    enable row level security;
alter table public.safety_timers    enable row level security;
alter table public.incident_events  enable row level security;

drop policy if exists "dev_all_app_users" on public.app_users;
drop policy if exists "dev_all_contacts" on public.emergency_contacts;
drop policy if exists "dev_all_sos" on public.sos_incidents;
drop policy if exists "dev_all_timers" on public.safety_timers;
drop policy if exists "dev_all_incidents" on public.incident_events;

create policy "dev_all_app_users" on public.app_users for all using (true) with check (true);
create policy "dev_all_contacts" on public.emergency_contacts for all using (true) with check (true);
create policy "dev_all_sos" on public.sos_incidents for all using (true) with check (true);
create policy "dev_all_timers" on public.safety_timers for all using (true) with check (true);
create policy "dev_all_incidents" on public.incident_events for all using (true) with check (true);

grant all on all tables in schema public to anon, authenticated, service_role;
