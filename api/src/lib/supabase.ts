import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getServerEnv } from '../env';

let adminClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the service-role key.
 * Never expose this key or client to mobile/web bundles.
 */
export function getSupabaseAdmin(): SupabaseClient {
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
