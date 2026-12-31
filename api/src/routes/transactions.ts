
import { Hono } from 'hono';
import { z } from 'zod';

import { isValidCalendarDate, toUkYearMonth } from '../lib/date.js';
import { readPence, toSafePence } from '../lib/pence.js';
import { fail, ok } from '../lib/response.js';
import { logDbError } from '../lib/dbLog.js';
import { getUserSupabase, type DbClient } from '../lib/supabase.js';
import { isSubPotCompatible, type SubPotScope } from '../lib/subPotScope.js';
import { requireAuth, type AuthEnv } from '../middleware/auth.js';

const bucketSchema = z.enum(['needs', 'wants', 'savings', 'debt']);

const createTransactionSchema = z.object({
  description: z.string().trim().min(1).max(200),
  amountPence: z
    .number()
    .int()
    .min(-Number.MAX_SAFE_INTEGER)
    .max(Number.MAX_SAFE_INTEGER)
    .refine((value) => value !== 0, {
      message: 'Amount cannot be zero.',
    }),
  transactionDate: z.string().refine(isValidCalendarDate, {
    message: 'Invalid transaction date.',
  }),
  bucket: bucketSchema.nullable().optional(),
  subPotId: z.string().uuid().nullable().optional(),
});

const updateTransactionSchema = createTransactionSchema.partial();

async function getSubPotAccess(
  supabase: DbClient,
  userId: string,
  subPotId: string,
  householdId: string | null,
): Promise<SubPotScope | null> {
  const { data: pot, error: potError } = await supabase
    .from('budget_sub_pots')
    .select('bucket_id')
    .eq('id', subPotId)
    .maybeSingle();

  if (potError) {
    logDbError('budget_sub_pots', potError);
    throw new Error('Could not check sub-pot access.');
  }

  if (!pot) return null;

  const { data: bucket, error: bucketError } = await supabase
    .from('budget_buckets')
    .select('id, bucket, budget_id')
    .eq('id', pot.bucket_id)
    .maybeSingle();

  if (bucketError) {
    logDbError('budget_buckets', bucketError);
    throw new Error('Could not check sub-pot access.');
  }

  if (!bucket) return null;

  const { data: budget, error: budgetError } = await supabase
    .from('budgets')
    .select('id, owner_user_id, household_id, month')
    .eq('id', bucket.budget_id)
    .maybeSingle();

  if (budgetError) {
    logDbError('budgets', budgetError);
    throw new Error('Could not check sub-pot access.');
  }

  if (!budget) return null;

  if (householdId !== null && budget.household_id !== householdId) return null;

  if (budget.owner_user_id !== userId) {
    if (!budget.household_id) return null;

    const { data: membership, error: membershipError } = await supabase
      .from('household_members')
      .select('user_id')
      .eq('household_id', budget.household_id)
      .eq('user_id', userId)
      .maybeSingle();

    if (membershipError) {
      logDbError('household_members', membershipError);
      throw new Error('Could not check sub-pot access.');
    }

    if (!membership) return null;
  }

  return {
    month: budget.month,
    bucket: bucket.bucket as SubPotScope['bucket'],
  };
}

export const transactionsRouter = new Hono<AuthEnv>();

transactionsRouter.use('*', requireAuth);

transactionsRouter.get('/', async (c) => {
  const userId = c.get('authUser').id;
  const month = c.req.query('month');
  const search = c.req.query('search')?.trim();
  const bucket = c.req.query('bucket');

  const limit = Math.min(
    100,
    Math.max(1, Number(c.req.query('limit') ?? 20) || 20),
  );

  const offset = Math.max(
    0,
    Number(c.req.query('offset') ?? 0) || 0,
  );

  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return fail(c, 400, 'INVALID_MONTH', 'Invalid month filter.');
  }

  if (
    bucket &&
    bucket !== 'none' &&
    !bucketSchema.safeParse(bucket).success
  ) {
    return fail(c, 400, 'INVALID_BUCKET', 'Invalid bucket filter.');
  }

  const supabase = getUserSupabase(c.get('authUser').accessToken);

  let query = supabase
    .from('transactions')
    .select(
      'id, description, amount_pence, transaction_date, month, bucket, sub_pot_id, created_at, updated_at',
      { count: 'exact' },
    )
    .eq('owner_user_id', userId)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id')
    .range(offset, offset + limit - 1);

  if (month) {
    query = query.eq('month', month);
  }

  if (search) {
    query = query.ilike('description', `%${search}%`);
  }

  if (bucket === 'none') {
    query = query.is('bucket', null);
  } else if (bucket) {
    query = query.eq('bucket', bucket);
  }

  const { data, error, count } = await query;

  if (error) {
    logDbError('transactions', error);
    return fail(c, 500, 'DB_ERROR', 'Could not load transactions.');
  }

  const items = (data ?? []).map((row: {
    id: string;
    description: string;
    amount_pence: number | string;
    transaction_date: string;
    month: string;
    bucket: string | null;
    sub_pot_id: string | null;
    created_at: string;
    updated_at: string;
  }) => ({
    id: row.id,
    description: row.description,
    amountPence: toSafePence(readPence(row.amount_pence)),
    transactionDate: row.transaction_date,
    month: row.month,
    bucket: row.bucket,
    subPotId: row.sub_pot_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return ok(c, {
    items,
    total: count ?? items.length,
    limit,
    offset,
  });
});

transactionsRouter.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createTransactionSchema.safeParse(body);

  if (!parsed.success) {
    return fail(c, 400, 'INVALID_TRANSACTION', 'Invalid transaction payload.');
  }

  const userId = c.get('authUser').id;
  const month = toUkYearMonth(parsed.data.transactionDate);
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  if (parsed.data.subPotId) {
    let access: SubPotScope | null;

    try {
      access = await getSubPotAccess(supabase, userId, parsed.data.subPotId, null);
    } catch {
      return fail(
        c,
        500,
        'DB_ERROR',
        'Could not verify sub-pot access.',
      );
    }

    if (!access) {
      return fail(
        c,
        403,
        'FORBIDDEN',
        'Sub-pot is not available for this transaction.',
      );
    }

    if (!isSubPotCompatible(access, month, parsed.data.bucket ?? null)) {
      return fail(
        c,
        400,
        'INVALID_SUB_POT',
        'Sub-pot does not belong to this budget and month.',
      );
    }
  }

  const { data, error } = await supabase
    .from('transactions')
    .insert({
      owner_user_id: userId,
      description: parsed.data.description,
      amount_pence: parsed.data.amountPence,
      transaction_date: parsed.data.transactionDate,
      month,
      bucket: parsed.data.bucket ?? null,
      sub_pot_id: parsed.data.subPotId ?? null,
    })
    .select(
      'id, description, amount_pence, transaction_date, month, bucket, sub_pot_id, created_at, updated_at',
    )
    .maybeSingle();

  if (error) {
    logDbError('transactions', error);
    if (error.code === 'PZ004') {
      return fail(c, 400, 'INVALID_SUB_POT', 'Sub-pot does not belong to this budget and month.');
    }
    return fail(c, 500, 'DB_ERROR', 'Could not create transaction.');
  }

  if (!data) {
    return fail(c, 500, 'DB_ERROR', 'Could not create transaction.');
  }

  return ok(
    c,
    {
      id: data.id,
      description: data.description,
      amountPence: toSafePence(readPence(data.amount_pence)),
      transactionDate: data.transaction_date,
      month: data.month,
      bucket: data.bucket,
      subPotId: data.sub_pot_id,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
    201,
  );
});

transactionsRouter.patch('/:id', async (c) => {
  const id = c.req.param('id');

  if (!z.string().uuid().safeParse(id).success) {
    return fail(c, 400, 'INVALID_ID', 'Invalid transaction ID.');
  }

  const body = await c.req.json().catch(() => null);
  const parsed = updateTransactionSchema.safeParse(body);

  if (!parsed.success) {
    return fail(c, 400, 'INVALID_TRANSACTION', 'Invalid transaction update.');
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.description !== undefined) {
    patch.description = parsed.data.description;
  }

  if (parsed.data.amountPence !== undefined) {
    patch.amount_pence = parsed.data.amountPence;
  }

  if (parsed.data.transactionDate !== undefined) {
    patch.transaction_date = parsed.data.transactionDate;
    patch.month = toUkYearMonth(parsed.data.transactionDate);
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  if (parsed.data.bucket !== undefined) {
    patch.bucket = parsed.data.bucket;
  }

  const touchesAssociation =
    parsed.data.subPotId !== undefined ||
    parsed.data.bucket !== undefined ||
    parsed.data.transactionDate !== undefined;

  if (touchesAssociation) {
    const { data: existing, error: existingError } = await supabase
      .from('transactions')
      .select('month, bucket, sub_pot_id, household_id')
      .eq('id', id)
      .eq('owner_user_id', userId)
      .maybeSingle();

    if (existingError) {
      logDbError('transactions', existingError);
      return fail(c, 500, 'DB_ERROR', 'Could not update transaction.');
    }

    if (!existing) {
      return fail(c, 404, 'NOT_FOUND', 'Transaction not found.');
    }

    const targetSubPotId =
      parsed.data.subPotId === undefined
        ? existing.sub_pot_id
        : parsed.data.subPotId;
    const targetBucket =
      parsed.data.bucket === undefined ? existing.bucket : parsed.data.bucket;
    const targetMonth =
      parsed.data.transactionDate === undefined
        ? existing.month
        : toUkYearMonth(parsed.data.transactionDate);

    if (targetSubPotId) {
      let access: SubPotScope | null;

      try {
        access = await getSubPotAccess(supabase, userId, targetSubPotId, existing.household_id);
      } catch {
        return fail(
          c,
          500,
          'DB_ERROR',
          'Could not verify sub-pot access.',
        );
      }

      if (!access) {
        return fail(
          c,
          403,
          'FORBIDDEN',
          'Sub-pot is not available for this transaction.',
        );
      }

      if (!isSubPotCompatible(access, targetMonth, targetBucket)) {
        return fail(
          c,
          400,
          'INVALID_SUB_POT',
          'Sub-pot does not belong to this budget and month.',
        );
      }
    }

    if (parsed.data.subPotId !== undefined) {
      patch.sub_pot_id = parsed.data.subPotId ?? null;
    }
  }

  const { data, error } = await supabase
    .from('transactions')
    .update(patch)
    .eq('id', id)
    .eq('owner_user_id', userId)
    .select(
      'id, description, amount_pence, transaction_date, month, bucket, sub_pot_id, created_at, updated_at',
    )
    .maybeSingle();

  if (error) {
    logDbError('transactions', error);
    if (error.code === 'PZ004') {
      return fail(c, 400, 'INVALID_SUB_POT', 'Sub-pot does not belong to this budget and month.');
    }
    return fail(c, 500, 'DB_ERROR', 'Could not update transaction.');
  }

  if (!data) {
    return fail(c, 404, 'NOT_FOUND', 'Transaction not found.');
  }

  return ok(c, {
    id: data.id,
    description: data.description,
    amountPence: toSafePence(readPence(data.amount_pence)),
    transactionDate: data.transaction_date,
    month: data.month,
    bucket: data.bucket,
    subPotId: data.sub_pot_id,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  });
});

transactionsRouter.delete('/:id', async (c) => {
  const id = c.req.param('id');

  if (!z.string().uuid().safeParse(id).success) {
    return fail(c, 400, 'INVALID_ID', 'Invalid transaction ID.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .eq('owner_user_id', userId)
    .select('id')
    .maybeSingle();

  if (error) {
    logDbError('transactions', error);
    return fail(c, 500, 'DB_ERROR', 'Could not delete transaction.');
  }

  if (!data) {
    return fail(c, 404, 'NOT_FOUND', 'Transaction not found.');
  }

  return ok(c, { deletedId: data.id });
});
