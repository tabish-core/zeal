import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';

import {
  BUCKET_ORDER,
  calculateBucketAmounts,
  DEFAULT_PERCENTAGES,
  type BucketKey,
} from '../lib/budgetCalc';
import { fail, ok } from '../lib/response';
import { logDbError } from '../lib/dbLog';
import { getUserSupabase, type DbClient } from '../lib/supabase';
import { requireAuth, type AuthEnv } from '../middleware/auth';

const bucketSchema = z.enum(['needs', 'wants', 'savings', 'debt']);

const monthParamSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

const splitSchema = z
  .object({
    percentages: z.object({
      needs: z.number().int().min(0).max(100),
      wants: z.number().int().min(0).max(100),
      savings: z.number().int().min(0).max(100),
      debt: z.number().int().min(0).max(100),
    }),
  })
  .refine(
    (data) => {
      const p = data.percentages;
      return p.needs + p.wants + p.savings + p.debt === 100;
    },
    { message: 'Budget percentages must total 100%.' },
  );

const incomeSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1).max(120),
  type: z.enum(['salary', 'one_off']),
  amountPence: z.number().int().positive(),
});

const incomeUpdateSchema = incomeSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one income field to update.',
  });

const subPotSchema = z.object({
  bucket: bucketSchema,
  name: z.string().trim().min(1).max(120),
  plannedAmountPence: z.number().int().nonnegative(),
});

const subPotUpdateSchema = subPotSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one sub-pot field to update.',
  });

export const budgetsRouter = new Hono<AuthEnv>();

budgetsRouter.use('*', requireAuth);

async function getOrCreatePrivateBudgetId(
  supabase: DbClient,
  userId: string,
  month: string,
): Promise<string> {
  // The budgets.owner_user_id FK targets profiles(id). Ensure the verified
  // user's own profile row exists through the user-scoped client before budget
  // creation; the profiles own-row INSERT policy authorizes exactly this.
  const profileResult = await supabase
    .from('profiles')
    .upsert(
      { id: userId, display_name: null, currency: 'GBP' },
      { onConflict: 'id', ignoreDuplicates: true },
    );
  if (profileResult.error) {
    logDbError('profiles', profileResult.error);
    throw new Error('Failed to ensure profile row.');
  }

  const existingResult = await supabase
    .from('budgets')
    .select('id')
    .eq('owner_user_id', userId)
    .eq('month', month)
    .maybeSingle();
  if (existingResult.error) {
    logDbError('budgets', existingResult.error);
    throw new Error('Failed to load monthly budget.');
  }
  if (existingResult.data?.id) return existingResult.data.id;

  const budgetInsert = { id: randomUUID(), owner_user_id: userId, month, currency: 'GBP' };
  const { error } = await supabase
    .from('budgets')
    .insert(budgetInsert)

  if (error) {
    logDbError('budgets', error);
    if (error.code === '23505') {
      const racedBudget = await supabase
        .from('budgets')
        .select('id')
        .eq('owner_user_id', userId)
        .eq('month', month)
        .maybeSingle();
      if (!racedBudget.error && racedBudget.data?.id) return racedBudget.data.id;
    }
    throw new Error('Failed to create monthly budget.');
  }

  const defaultRows = BUCKET_ORDER.map((bucket) => ({
    budget_id: budgetInsert.id,
    bucket,
    percentage: DEFAULT_PERCENTAGES[bucket],
  }));
  const { error: bucketSeedError } = await supabase
    .from('budget_buckets')
    .insert(defaultRows);
  if (bucketSeedError) {
    logDbError('budget_buckets', bucketSeedError);
    throw new Error('Failed to seed budget buckets.');
  }

  return budgetInsert.id;
}

budgetsRouter.get('/:month', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  if (!parsedMonth.success) {
    return fail(c, 400, 'INVALID_MONTH', 'Month must be in YYYY-MM format.');
  }

  const month = parsedMonth.data;
  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  const budgetResult = await supabase
    .from('budgets')
    .select('id, month')
    .eq('owner_user_id', userId)
    .eq('month', month)
    .maybeSingle();
  if (budgetResult.error) {
    logDbError('budgets', budgetResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget.');
  }
  const budget = budgetResult.data;

  const txResult = await supabase
    .from('transactions')
    .select('amount_pence, bucket')
    .eq('owner_user_id', userId)
    .eq('month', month);
  if (txResult.error) {
    logDbError('transactions', txResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget spending.');
  }
  const txRows = txResult.data;

  const actualByBucket: Record<BucketKey, number> = {
    needs: 0,
    wants: 0,
    savings: 0,
    debt: 0,
  };
  let unbucketedSpentPence = 0;
  let totalSpentPence = 0;

  for (const row of txRows ?? []) {
    const amount = Number(row.amount_pence);
    totalSpentPence += amount;
    if (row.bucket && (BUCKET_ORDER as readonly string[]).includes(row.bucket)) {
      actualByBucket[row.bucket as BucketKey] += amount;
    } else {
      unbucketedSpentPence += amount;
    }
  }

  if (!budget) {
    return ok(c, {
      budgetId: null,
      month,
      hasBudget: false,
      totalIncomePence: 0,
      totalSpentPence,
      unbucketedSpentPence,
      remainingPence: -totalSpentPence,
      percentages: DEFAULT_PERCENTAGES,
      incomeEntries: [],
      buckets: BUCKET_ORDER.map((bucket) => ({
        bucket,
        percentage: DEFAULT_PERCENTAGES[bucket],
        plannedPence: 0,
        spentPence: actualByBucket[bucket],
        remainingPence: -actualByBucket[bucket],
        subPots: [],
      })),
    });
  }

  const [incomeResult, bucketResult] = await Promise.all([
    supabase
      .from('budget_income_entries')
      .select('id, label, type, amount_pence')
      .eq('budget_id', budget.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('budget_buckets')
      .select('id, bucket, percentage')
      .eq('budget_id', budget.id),
  ]);
  if (incomeResult.error) {
    logDbError('budget_income_entries', incomeResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load income entries.');
  }
  if (bucketResult.error) {
    logDbError('budget_buckets', bucketResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load bucket allocations.');
  }
  const incomeRows = incomeResult.data;
  const bucketRows = bucketResult.data;

  const percentages: Record<BucketKey, number> = { ...DEFAULT_PERCENTAGES };
  const bucketIds = new Map<BucketKey, string>();
  for (const row of bucketRows ?? []) {
    const key = row.bucket as BucketKey;
    percentages[key] = row.percentage;
    bucketIds.set(key, row.id);
  }

  interface PotRow {
    readonly id: string;
    readonly bucket_id: string;
    readonly name: string;
    readonly planned_amount_pence: number | string;
  }

  let potRows: readonly PotRow[] = [];
  if (bucketIds.size > 0) {
    const potResult = await supabase
      .from('budget_sub_pots')
      .select('id, bucket_id, name, planned_amount_pence')
      .in('bucket_id', Array.from(bucketIds.values()))
      .order('created_at', { ascending: true });
    if (potResult.error) {
      logDbError('budget_sub_pots', potResult.error);
      return fail(c, 500, 'DB_ERROR', 'Could not load sub-pots.');
    }
    potRows = (potResult.data ?? []) as readonly PotRow[];
  }

  const potIds = potRows.map((row) => row.id);
  let countRows: readonly { readonly sub_pot_id: string | null }[] = [];
  if (potIds.length > 0) {
    const countResult = await supabase
      .from('transactions')
      .select('sub_pot_id')
      .in('sub_pot_id', potIds);
    if (countResult.error) {
      logDbError('transactions', countResult.error);
      return fail(c, 500, 'DB_ERROR', 'Could not load sub-pot usage.');
    }
    countRows = (countResult.data ?? []) as readonly { readonly sub_pot_id: string | null }[];
  }

  const potCounts = new Map<string, number>();
  for (const row of countRows) {
    if (row.sub_pot_id) {
      potCounts.set(row.sub_pot_id, (potCounts.get(row.sub_pot_id) ?? 0) + 1);
    }
  }

  const subPotsByBucket = new Map<BucketKey, Array<{
    id: string;
    name: string;
    plannedAmountPence: number;
    transactionCount: number;
    bucketId: string;
  }>>();
  for (const row of potRows) {
    const bucketEntry = Array.from(bucketIds.entries()).find(([, id]) => id === row.bucket_id);
    if (!bucketEntry) continue;
    const bucket = bucketEntry[0];
    const list = subPotsByBucket.get(bucket) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      plannedAmountPence: Number(row.planned_amount_pence),
      transactionCount: potCounts.get(row.id) ?? 0,
      bucketId: row.bucket_id,
    });
    subPotsByBucket.set(bucket, list);
  }

  const incomeEntries = (incomeRows ?? []).map((row) => ({
    id: row.id,
    label: row.label,
    type: row.type as 'salary' | 'one_off',
    amount: Number(row.amount_pence),
  }));
  const totalIncomePence = incomeEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const planned = calculateBucketAmounts(totalIncomePence, percentages);

  return ok(c, {
    budgetId: budget.id,
    month,
    hasBudget: true,
    totalIncomePence,
    totalSpentPence,
    unbucketedSpentPence,
    remainingPence: totalIncomePence - totalSpentPence,
    percentages,
    incomeEntries,
    buckets: BUCKET_ORDER.map((bucket) => ({
      bucket,
      bucketId: bucketIds.get(bucket) ?? null,
      percentage: percentages[bucket],
      plannedPence: planned[bucket],
      spentPence: actualByBucket[bucket],
      remainingPence: planned[bucket] - actualByBucket[bucket],
      subPots: subPotsByBucket.get(bucket) ?? [],
    })),
  });
});

budgetsRouter.put('/:month/split', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  if (!parsedMonth.success) {
    return fail(c, 400, 'INVALID_MONTH', 'Month must be in YYYY-MM format.');
  }
  const body = await c.req.json().catch(() => null);
  const parsedBody = splitSchema.safeParse(body);
  if (!parsedBody.success) {
    return fail(c, 400, 'INVALID_SPLIT', parsedBody.error.issues[0]?.message ?? 'Invalid split.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);
  let budgetId: string;
  try {
    budgetId = await getOrCreatePrivateBudgetId(supabase, userId, parsedMonth.data);
  } catch {
    return fail(c, 500, 'DB_ERROR', 'Could not create or load the monthly budget.');
  }

  const rows = BUCKET_ORDER.map((bucket) => ({
    budget_id: budgetId,
    bucket,
    percentage: parsedBody.data.percentages[bucket],
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from('budget_buckets')
    .upsert(rows, { onConflict: 'budget_id,bucket' });

  if (error) {
    logDbError('budget_buckets', error);
    return fail(c, 500, 'DB_ERROR', 'Could not save bucket percentages.');
  }

  return ok(c, { budgetId, month: parsedMonth.data, percentages: parsedBody.data.percentages });
});

budgetsRouter.post('/:month/income', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  if (!parsedMonth.success) {
    return fail(c, 400, 'INVALID_MONTH', 'Month must be in YYYY-MM format.');
  }
  const body = await c.req.json().catch(() => null);
  const parsedBody = incomeSchema.safeParse(body);
  if (!parsedBody.success) {
    return fail(c, 400, 'INVALID_INCOME', 'Provide a label, type, and positive amount in pence.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);
  let budgetId: string;
  try {
    budgetId = await getOrCreatePrivateBudgetId(supabase, userId, parsedMonth.data);
  } catch {
    return fail(c, 500, 'DB_ERROR', 'Could not create or load the monthly budget.');
  }

  const row = {
    ...(parsedBody.data.id ? { id: parsedBody.data.id } : {}),
    budget_id: budgetId,
    label: parsedBody.data.label,
    type: parsedBody.data.type,
    amount_pence: parsedBody.data.amountPence,
  };
  const query = parsedBody.data.id
    ? supabase.from('budget_income_entries').upsert(row, { onConflict: 'id' })
    : supabase.from('budget_income_entries').insert(row);
  const { data, error } = await query.select('id, label, type, amount_pence').single();

  if (error) {
    logDbError('budget_income_entries', error);
    return fail(c, 500, 'DB_ERROR', 'Could not save income entry.');
  }
  if (!data) {
    return fail(c, 500, 'DB_ERROR', 'Could not save income entry.');
  }

  return ok(
    c,
    {
      id: data.id,
      label: data.label,
      type: data.type,
      amount: Number(data.amount_pence),
    },
    201,
  );
});

budgetsRouter.delete('/:month/income/:id', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  const incomeId = c.req.param('id');
  if (!parsedMonth.success || !z.string().uuid().safeParse(incomeId).success) {
    return fail(c, 400, 'INVALID_INPUT', 'Invalid month or income ID.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  const budgetResult = await supabase
    .from('budgets')
    .select('id')
    .eq('owner_user_id', userId)
    .eq('month', parsedMonth.data)
    .maybeSingle();
  if (budgetResult.error) {
    logDbError('budgets', budgetResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget.');
  }
  const budget = budgetResult.data;

  if (!budget) {
    return fail(c, 404, 'NOT_FOUND', 'Budget not found.');
  }

  const { error } = await supabase
    .from('budget_income_entries')
    .delete()
    .eq('id', incomeId)
    .eq('budget_id', budget.id);

  if (error) {
    logDbError('budget_income_entries', error);
    return fail(c, 500, 'DB_ERROR', 'Could not remove income entry.');
  }

  return ok(c, { deletedId: incomeId });
});

budgetsRouter.patch('/:month/income/:id', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  const incomeId = c.req.param('id');
  if (!parsedMonth.success || !z.string().uuid().safeParse(incomeId).success) {
    return fail(c, 400, 'INVALID_INPUT', 'Invalid month or income ID.');
  }

  const body = await c.req.json().catch(() => null);
  const parsedBody = incomeUpdateSchema.safeParse(body);
  if (!parsedBody.success) {
    return fail(c, 400, 'INVALID_INCOME', 'Invalid income update.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  const budgetResult = await supabase
    .from('budgets')
    .select('id')
    .eq('owner_user_id', userId)
    .eq('month', parsedMonth.data)
    .maybeSingle();
  if (budgetResult.error) {
    logDbError('budgets', budgetResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget.');
  }
  const budget = budgetResult.data;

  if (!budget) {
    return fail(c, 404, 'NOT_FOUND', 'Budget not found.');
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsedBody.data.label !== undefined) patch.label = parsedBody.data.label;
  if (parsedBody.data.type !== undefined) patch.type = parsedBody.data.type;
  if (parsedBody.data.amountPence !== undefined) patch.amount_pence = parsedBody.data.amountPence;

  const { data, error } = await supabase
    .from('budget_income_entries')
    .update(patch)
    .eq('id', incomeId)
    .eq('budget_id', budget.id)
    .select('id, label, type, amount_pence')
    .single();

  if (error) {
    logDbError('budget_income_entries', error);
    return fail(c, 500, 'DB_ERROR', 'Could not update income entry.');
  }
  if (!data) {
    return fail(c, 404, 'NOT_FOUND', 'Income entry not found.');
  }

  return ok(c, {
    id: data.id,
    label: data.label,
    type: data.type as 'salary' | 'one_off',
    amount: Number(data.amount_pence),
  });
});

budgetsRouter.post('/:month/subpots', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  if (!parsedMonth.success) {
    return fail(c, 400, 'INVALID_MONTH', 'Month must be in YYYY-MM format.');
  }

  const body = await c.req.json().catch(() => null);
  const parsedBody = subPotSchema.safeParse(body);
  if (!parsedBody.success) {
    return fail(c, 400, 'INVALID_SUB_POT', 'Provide a bucket, name, and planned amount in pence.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);
  let budgetId: string;
  try {
    budgetId = await getOrCreatePrivateBudgetId(supabase, userId, parsedMonth.data);
  } catch {
    return fail(c, 500, 'DB_ERROR', 'Could not create or load the monthly budget.');
  }

  const bucketRowResult = await supabase
    .from('budget_buckets')
    .select('id')
    .eq('budget_id', budgetId)
    .eq('bucket', parsedBody.data.bucket)
    .maybeSingle();
  if (bucketRowResult.error) {
    logDbError('budget_buckets', bucketRowResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget buckets.');
  }
  const bucketRow = bucketRowResult.data;

  if (!bucketRow) {
    return fail(c, 404, 'NOT_FOUND', 'Budget bucket not found.');
  }

  const { data, error } = await supabase
    .from('budget_sub_pots')
    .insert({
      bucket_id: bucketRow.id,
      name: parsedBody.data.name,
      planned_amount_pence: parsedBody.data.plannedAmountPence,
    })
    .select('id, name, planned_amount_pence')
    .single();

  if (error) {
    logDbError('budget_sub_pots', error);
    return fail(c, 500, 'DB_ERROR', 'Could not create sub-pot.');
  }
  if (!data) {
    return fail(c, 500, 'DB_ERROR', 'Could not create sub-pot.');
  }

  return ok(
    c,
    {
      id: data.id,
      name: data.name,
      bucket: parsedBody.data.bucket,
      plannedAmountPence: Number(data.planned_amount_pence),
      transactionCount: 0,
      bucketId: bucketRow.id,
    },
    201,
  );
});

budgetsRouter.patch('/:month/subpots/:id', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  const subPotId = c.req.param('id');
  if (!parsedMonth.success || !z.string().uuid().safeParse(subPotId).success) {
    return fail(c, 400, 'INVALID_INPUT', 'Invalid month or sub-pot ID.');
  }

  const body = await c.req.json().catch(() => null);
  const parsedBody = subPotUpdateSchema.safeParse(body);
  if (!parsedBody.success) {
    return fail(c, 400, 'INVALID_SUB_POT', 'Invalid sub-pot update.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  const budgetResult = await supabase
    .from('budgets')
    .select('id')
    .eq('owner_user_id', userId)
    .eq('month', parsedMonth.data)
    .maybeSingle();
  if (budgetResult.error) {
    logDbError('budgets', budgetResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget.');
  }
  const budget = budgetResult.data;

  if (!budget) {
    return fail(c, 404, 'NOT_FOUND', 'Budget not found.');
  }

  const potResult = await supabase
    .from('budget_sub_pots')
    .select('id, bucket_id')
    .eq('id', subPotId)
    .maybeSingle();
  if (potResult.error) {
    logDbError('budget_sub_pots', potResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load sub-pot.');
  }
  const pot = potResult.data;

  if (!pot) {
    return fail(c, 404, 'NOT_FOUND', 'Sub-pot not found.');
  }

  const potBucketResult = await supabase
    .from('budget_buckets')
    .select('budget_id')
    .eq('id', pot.bucket_id)
    .maybeSingle();
  if (potBucketResult.error) {
    logDbError('budget_buckets', potBucketResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget buckets.');
  }
  const potBucket = potBucketResult.data;

  if (!potBucket || potBucket.budget_id !== budget.id) {
    return fail(c, 404, 'NOT_FOUND', 'Sub-pot not found.');
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsedBody.data.name !== undefined) patch.name = parsedBody.data.name;
  if (parsedBody.data.plannedAmountPence !== undefined) patch.planned_amount_pence = parsedBody.data.plannedAmountPence;

  let bucketId = pot.bucket_id;
  let bucketKey = parsedBody.data.bucket;
  if (bucketKey !== undefined) {
    const newBucketResult = await supabase
      .from('budget_buckets')
      .select('id')
      .eq('budget_id', budget.id)
      .eq('bucket', bucketKey)
      .maybeSingle();
    if (newBucketResult.error) {
      logDbError('budget_buckets', newBucketResult.error);
      return fail(c, 500, 'DB_ERROR', 'Could not load budget buckets.');
    }
    const newBucket = newBucketResult.data;

    if (!newBucket) {
      return fail(c, 400, 'INVALID_BUCKET', 'Bucket is not available for this budget.');
    }
    bucketId = newBucket.id;
    patch.bucket_id = bucketId;
  }

  const { data, error } = await supabase
    .from('budget_sub_pots')
    .update(patch)
    .eq('id', subPotId)
    .select('id, bucket_id, name, planned_amount_pence')
    .single();

  if (error) {
    logDbError('budget_sub_pots', error);
    return fail(c, 500, 'DB_ERROR', 'Could not update sub-pot.');
  }
  if (!data) {
    return fail(c, 500, 'DB_ERROR', 'Could not update sub-pot.');
  }

  const countResult = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('sub_pot_id', subPotId);
  if (countResult.error) {
    logDbError('transactions', countResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load sub-pot usage.');
  }
  const count = countResult.count;

  const bucketLabelResult = await supabase
    .from('budget_buckets')
    .select('bucket')
    .eq('id', data.bucket_id)
    .maybeSingle();
  if (bucketLabelResult.error) {
    logDbError('budget_buckets', bucketLabelResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget buckets.');
  }
  const bucketRow = bucketLabelResult.data;

  return ok(c, {
    id: data.id,
    name: data.name,
    bucket: (bucketRow?.bucket ?? bucketKey ?? 'needs') as BucketKey,
    plannedAmountPence: Number(data.planned_amount_pence),
    transactionCount: count ?? 0,
    bucketId: data.bucket_id,
  });
});

budgetsRouter.delete('/:month/subpots/:id', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  const subPotId = c.req.param('id');
  if (!parsedMonth.success || !z.string().uuid().safeParse(subPotId).success) {
    return fail(c, 400, 'INVALID_INPUT', 'Invalid month or sub-pot ID.');
  }

  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  const budgetResult = await supabase
    .from('budgets')
    .select('id')
    .eq('owner_user_id', userId)
    .eq('month', parsedMonth.data)
    .maybeSingle();
  if (budgetResult.error) {
    logDbError('budgets', budgetResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget.');
  }
  const budget = budgetResult.data;

  if (!budget) {
    return fail(c, 404, 'NOT_FOUND', 'Budget not found.');
  }

  const potResult = await supabase
    .from('budget_sub_pots')
    .select('id, bucket_id')
    .eq('id', subPotId)
    .maybeSingle();
  if (potResult.error) {
    logDbError('budget_sub_pots', potResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load sub-pot.');
  }
  const pot = potResult.data;

  if (!pot) {
    return fail(c, 404, 'NOT_FOUND', 'Sub-pot not found.');
  }

  const potBucketResult = await supabase
    .from('budget_buckets')
    .select('budget_id')
    .eq('id', pot.bucket_id)
    .maybeSingle();
  if (potBucketResult.error) {
    logDbError('budget_buckets', potBucketResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget buckets.');
  }
  const potBucket = potBucketResult.data;

  if (!potBucket || potBucket.budget_id !== budget.id) {
    return fail(c, 404, 'NOT_FOUND', 'Sub-pot not found.');
  }

  const countResult = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('sub_pot_id', subPotId);
  if (countResult.error) {
    logDbError('transactions', countResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load sub-pot usage.');
  }
  const count = countResult.count;

  if ((count ?? 0) > 0) {
    return fail(c, 409, 'SUB_POT_IN_USE', 'This sub-pot has linked transactions and cannot be deleted.');
  }

  const { error } = await supabase
    .from('budget_sub_pots')
    .delete()
    .eq('id', subPotId);

  if (error) {
    logDbError('budget_sub_pots', error);
    return fail(c, 500, 'DB_ERROR', 'Could not delete sub-pot.');
  }

  return ok(c, { deletedId: subPotId });
});

