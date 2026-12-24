import type { MiddlewareHandler } from 'hono';

import { fail } from '../lib/response';
import { getSupabaseAdmin } from '../lib/supabase';

export interface AuthenticatedUser {
  readonly id: string;
  readonly email: string | null;
}

export interface AuthEnv {
  Variables: {
    authUser: AuthenticatedUser;
  };
}

/**
 * Verifies the Supabase Auth JWT from Authorization header.
 * Never trusts client-provided user IDs.
 */
export const requireAuth: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const header = c.req.header('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    return fail(c, 401, 'UNAUTHORIZED', 'Missing Bearer access token.');
  }

  const token = match[1].trim();
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return fail(c, 401, 'UNAUTHORIZED', 'Invalid or expired access token.');
  }

  c.set('authUser', {
    id: data.user.id,
    email: data.user.email ?? null,
  });

  await next();
};

