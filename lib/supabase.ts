import 'server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase service-role client (server side ONLY).
 *
 * The service role key bypasses Row Level Security and must never be exposed
 * to the browser — never prefix it with NEXT_PUBLIC_ and never import this
 * module from a client component (the `server-only` guard enforces that).
 */

let cached: SupabaseClient | null = null;

export class SupabaseNotConfiguredError extends Error {
  readonly status = 503;

  constructor() {
    super('Supabase is not configured on the server (set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
    this.name = 'SupabaseNotConfiguredError';
  }
}

export function getSupabaseAdmin(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey || url.startsWith('your_') || serviceRoleKey.startsWith('your_')) {
    throw new SupabaseNotConfiguredError();
  }

  cached = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  return cached;
}
