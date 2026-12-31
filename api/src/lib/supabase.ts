import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getServerEnv } from '../env.js';

export type DbClient = SupabaseClient;

let adminClient: DbClient | null = null;
let authClient: DbClient | null = null;
const userClients = new Map<string, DbClient>();
const MAX_CACHED_USER_CLIENTS = 64;

/**
 * Server-side Supabase client for token verification only.
 *
 * `auth.getUser(token)` verifies the JWT signature against the Supabase Auth
 * service using the publishable (anon) key; the service-role key is NOT
 * required for verification and must not be used for it.
 */
export function getSupabaseAuthClient(): DbClient {
  if (authClient) return authClient;

  const env = getServerEnv();
  authClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return authClient;
}

/**
 * Server-only Supabase client using the service-role key.
 * Bypasses row-level security; keep it for administrative operations only
 * (auth token verification). Never use it for user-facing financial queries.
 * Never expose this key or client to mobile/web bundles.
 */
export function getSupabaseAdmin(): DbClient {
  if (adminClient) return adminClient;

  const env = getServerEnv();
  adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return adminClient;
}

/**
 * Supabase client scoped to the authenticated user's verified JWT.
 *
 * Data requests carry the user's bearer token (via the `accessToken` option,
 * which supabase-js applies to PostgREST calls), so Postgres row-level
 * security policies enforce ownership and household access on top of the
 * route handlers' explicit authorization checks. The anon key is used for
 * transport/auth endpoints only.
 *
 * The token must come from the server-side verified auth context, never from
 * a client-supplied user ID.
 */
export function getUserSupabase(accessToken: string): DbClient {
  const cached = userClients.get(accessToken);
  if (cached) return cached;

  const env = getServerEnv();
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    accessToken: async () => accessToken,
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  if (userClients.size >= MAX_CACHED_USER_CLIENTS) {
    const oldest = userClients.keys().next().value;
    if (oldest !== undefined) {
      userClients.delete(oldest);
    }
  }
  userClients.set(accessToken, client);

  return client;
}
