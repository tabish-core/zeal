import { Hono } from 'hono';
import { z } from 'zod';

import { fail, ok } from '../lib/response.js';
import { logDbError } from '../lib/dbLog.js';
import { getUserSupabase } from '../lib/supabase.js';
import { requireAuth, type AuthEnv } from '../middleware/auth.js';

const householdIdSchema = z.string().uuid();
const memberIdSchema = z.string().uuid();
const nameSchema = z.object({ name: z.string().trim().min(1).max(60) });

export const householdsRouter = new Hono<AuthEnv>();

householdsRouter.use('*', requireAuth);

householdsRouter.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = nameSchema.safeParse(body);
  if (!parsed.success) {
    return fail(c, 400, 'INVALID_NAME', 'Household name must be 1 to 60 characters.');
  }

  const supabase = getUserSupabase(c.get('authUser').accessToken);
  const { data, error } = await supabase
    .rpc('create_household', { household_name: parsed.data.name })
    .maybeSingle();

  if (error) {
    logDbError('households', error);
    return fail(c, 500, 'DB_ERROR', 'Could not create household.');
  }
  if (!data) return fail(c, 500, 'DB_ERROR', 'Could not create household.');

  const household = data as unknown as {
    id: string;
    name: string;
    created_at: string;
  };
  return ok(c, {
    id: household.id,
    name: household.name,
    createdAt: household.created_at,
    role: 'owner',
  }, 201);
});

householdsRouter.get('/', async (c) => {
  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);
  const { data, error } = await supabase
    .from('households')
    .select('id, name, created_at, household_members!inner(user_id, role)')
    .order('created_at', { ascending: false });

  if (error) {
    logDbError('households', error);
    return fail(c, 500, 'DB_ERROR', 'Could not load households.');
  }

  return ok(c, (data ?? [])
    .flatMap((household) =>
      household.household_members
        .filter((member) => member.user_id === userId)
        .map((member) => ({
          id: household.id,
          name: household.name,
          createdAt: household.created_at,
          role: member.role,
        })),
    ));
});

householdsRouter.get('/:householdId/members', async (c) => {
  const householdId = householdIdSchema.safeParse(c.req.param('householdId'));
  if (!householdId.success) return fail(c, 400, 'INVALID_ID', 'Invalid household ID.');

  const supabase = getUserSupabase(c.get('authUser').accessToken);
  const { data, error } = await supabase
    .rpc('get_household_members', { target_household_id: householdId.data });

  if (error) {
    logDbError('household_members', error);
    return fail(c, 500, 'DB_ERROR', 'Could not load household members.');
  }
  const members = (data ?? []) as Array<{
    user_id: string;
    display_name: string | null;
    role: 'owner' | 'member';
  }>;
  return ok(c, members.map((member) => ({
    userId: member.user_id,
    displayName: member.display_name,
    role: member.role,
  })));
});

householdsRouter.patch('/:householdId', async (c) => {
  const householdId = householdIdSchema.safeParse(c.req.param('householdId'));
  if (!householdId.success) return fail(c, 400, 'INVALID_ID', 'Invalid household ID.');

  const body = await c.req.json().catch(() => null);
  const parsed = nameSchema.safeParse(body);
  if (!parsed.success) return fail(c, 400, 'INVALID_NAME', 'Household name must be 1 to 60 characters.');

  const supabase = getUserSupabase(c.get('authUser').accessToken);
  const { data, error } = await supabase
    .from('households')
    .update({ name: parsed.data.name, updated_at: new Date().toISOString() })
    .eq('id', householdId.data)
    .select('id, name, created_at')
    .maybeSingle();

  if (error) {
    logDbError('households', error);
    return fail(c, 500, 'DB_ERROR', 'Could not update household.');
  }
  if (!data) return fail(c, 404, 'NOT_FOUND', 'Household not found.');
  return ok(c, { id: data.id, name: data.name, createdAt: data.created_at });
});

householdsRouter.delete('/:householdId/members/:userId', async (c) => {
  const householdId = householdIdSchema.safeParse(c.req.param('householdId'));
  const memberId = memberIdSchema.safeParse(c.req.param('userId'));
  if (!householdId.success || !memberId.success) {
    return fail(c, 400, 'INVALID_ID', 'Invalid household or user ID.');
  }

  const authUser = c.get('authUser');
  if (authUser.id === memberId.data) {
    return fail(c, 400, 'CANNOT_REMOVE_OWNER', 'The household owner cannot remove themselves.');
  }

  const supabase = getUserSupabase(authUser.accessToken);
  const { data, error } = await supabase
    .from('household_members')
    .delete()
    .eq('household_id', householdId.data)
    .eq('user_id', memberId.data)
    .select('user_id')
    .maybeSingle();

  if (error) {
    logDbError('household_members', error);
    return fail(c, 500, 'DB_ERROR', 'Could not remove household member.');
  }
  if (!data) return fail(c, 404, 'NOT_FOUND', 'Household member not found.');
  return ok(c, { householdId: householdId.data, userId: data.user_id });
});
