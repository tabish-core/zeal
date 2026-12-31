import type { MiddlewareHandler } from 'hono';

import { fail } from '../lib/response.js';
import { getSupabaseAuthClient } from '../lib/supabase.js';

export interface AuthenticatedUser {
  readonly id: string;
  readonly email: string | null;
  /** Server-verified access token used to build the user-scoped DB client. */
  readonly accessToken: string;
}

export interface AuthEnv {
  Variables: {
    authUser: AuthenticatedUser;
  };
}

/**
 * Verifies the Supabase Auth JWT from Authorization header.
 * Never trusts client-provided user IDs.
 *
 * Verification uses the publishable-key auth client; the service-role client
 * is reserved for genuinely administrative operations and must never gate
 * ordinary authenticated traffic.
 */
export const requireAuth: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const header = c.req.header('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    return fail(c, 401, 'UNAUTHORIZED', 'Missing Bearer access token.');
  }

  const token = match[1].trim();
  const supabase = getSupabaseAuthClient();
  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return fail(c, 401, 'UNAUTHORIZED', 'Invalid or expired access token.');
  }

  c.set('authUser', {
    id: data.user.id,
    email: data.user.email ?? null,
    accessToken: token,
  });

  await next();
};

