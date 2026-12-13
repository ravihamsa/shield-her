import { createClient } from '@supabase/supabase-js';

// Supabase connection for the frontend. The Java backend is the primary API
// (it writes to the Supabase Postgres database); this client is used when
// VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set, e.g. for future direct
// queries / realtime. Without them the app still works via the Java backend.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('YOUR_PROJECT_REF'));
export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null;
export const supabaseProjectRef = isSupabaseConfigured
  ? (() => { try { return new URL(url).hostname; } catch { return url; } })()
  : null;
