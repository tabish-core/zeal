
import { Hono } from 'hono';
import { z } from 'zod';

import {
  BUCKET_ORDER,
  calculateBucketAmounts,
  DEFAULT_PERCENTAGES,
  type BucketKey,
} from '../lib/budgetCalc.js';
import { readPence, toSafePence } from '../lib/pence.js';
import { readFinancialRows } from '../lib/readFinancialRows.js';
import { fail, ok } from '../lib/response.js';
import { logDbError } from '../lib/dbLog.js';
import { getUserSupabase } from '../lib/supabase.js';
import { requireAuth, type AuthEnv } from '../middleware/auth.js';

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
  amountPence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

const incomeUpdateSchema = incomeSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one income field to update.',
  });

const subPotSchema = z.object({
  bucket: bucketSchema,
  name: z.string().trim().min(1).max(120),
  plannedAmountPence: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

const subPotUpdateSchema = subPotSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one sub-pot field to update.',
  });

export const budgetsRouter = new Hono<AuthEnv>();

budgetsRouter.use('*', requireAuth);

async function getOrCreatePrivateBudgetId(
  supabase: ReturnType<typeof getUserSupabase>,
  month: string,
): Promise<string> {
  const { data, error } = await supabase.rpc(
    'get_or_create_private_budget',
    { target_month: month },
  );

  if (error || !data) {
    if (error) logDbError('budgets', error);
    throw new Error('Failed to create or load monthly budget.');
  }

  return data;
}

budgetsRouter.get('/:month', async (c) => {

  console.log("something")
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

  const txResult = await readFinancialRows((from, to) => supabase
    .from('transactions')
    .select('amount_pence, bucket')
    .eq('owner_user_id', userId)
    .eq('month', month)
    .order('id')
    .range(from, to));
  if (txResult.error) {
    logDbError('transactions', txResult.error);
    return fail(c, 500, 'DB_ERROR', 'Could not load budget spending.');
  }
  const txRows = txResult.data;

  const actualByBucket: Record<BucketKey, bigint> = { needs: 0n, wants: 0n, savings: 0n, debt: 0n };
  let unbucketedSpentPence = 0n;
  let totalSpentPence = 0n;

  for (const row of txRows) {
    const amount = readPence(row.amount_pence);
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
      totalSpentPence: toSafePence(totalSpentPence),
      unbucketedSpentPence: toSafePence(unbucketedSpentPence),
      remainingPence: toSafePence(-totalSpentPence),
      percentages: DEFAULT_PERCENTAGES,
      incomeEntries: [],
      buckets: BUCKET_ORDER.map((bucket) => ({
        bucket,
        percentage: DEFAULT_PERCENTAGES[bucket],
        plannedPence: 0,
        spentPence: toSafePence(actualByBucket[bucket]),
        remainingPence: toSafePence(-actualByBucket[bucket]),
        subPots: [],
      })),
    });
  }

  const [incomeResult, bucketResult] = await Promise.all([
    readFinancialRows((from, to) => supabase
      .from('budget_income_entries')
      .select('id, label, type, amount_pence')
      .eq('budget_id', budget.id)
      .order('created_at')
      .order('id')
      .range(from, to)),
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
    const potResult = await readFinancialRows((from, to) => supabase
      .from('budget_sub_pots')
      .select('id, bucket_id, name, planned_amount_pence')
      .in('bucket_id', Array.from(bucketIds.values()))
      .order('created_at')
      .order('id')
      .range(from, to));
    if (potResult.error) {
      logDbError('budget_sub_pots', potResult.error);
      return fail(c, 500, 'DB_ERROR', 'Could not load sub-pots.');
    }
    potRows = (potResult.data ?? []) as readonly PotRow[];
  }

  let countRows: readonly { readonly sub_pot_id: string | null }[] = [];
  if (potRows.length > 0) {
    const countResult = await readFinancialRows((from, to) => supabase
      .from('transactions')
      .select('sub_pot_id, budget_sub_pots!inner(bucket_id)')
      .in('budget_sub_pots.bucket_id', Array.from(bucketIds.values()))
      .order('id')
      .range(from, to));
    if (countResult.error) {
      logDbError('transactions', countResult.error);
      return fail(c, 500, 'DB_ERROR', 'Could not load sub-pot usage.');
    }
    countRows = countResult.data;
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
      plannedAmountPence: toSafePence(readPence(row.planned_amount_pence)),
      transactionCount: potCounts.get(row.id) ?? 0,
      bucketId: row.bucket_id,
    });
    subPotsByBucket.set(bucket, list);
  }
  for (const pots of subPotsByBucket.values()) {
    toSafePence(pots.reduce((sum, pot) => sum + BigInt(pot.plannedAmountPence), 0n));
  }

  const incomeEntries = (incomeRows ?? []).map((row) => ({
    id: row.id,
    label: row.label,
    type: row.type as 'salary' | 'one_off',
    amount: toSafePence(readPence(row.amount_pence)),
  }));
  const totalIncomePence = toSafePence(incomeEntries.reduce((sum, entry) => sum + BigInt(entry.amount), 0n));
  const planned = calculateBucketAmounts(totalIncomePence, percentages);

  return ok(c, {
    budgetId: budget.id,
    month,
    hasBudget: true,
    totalIncomePence,
    totalSpentPence: toSafePence(totalSpentPence),
    unbucketedSpentPence: toSafePence(unbucketedSpentPence),
    remainingPence: toSafePence(BigInt(totalIncomePence) - totalSpentPence),
    percentages,
    incomeEntries,
    buckets: BUCKET_ORDER.map((bucket) => ({
      bucket,
      bucketId: bucketIds.get(bucket) ?? null,
      percentage: percentages[bucket],
      plannedPence: planned[bucket],
      spentPence: toSafePence(actualByBucket[bucket]),
      remainingPence: toSafePence(BigInt(planned[bucket]) - actualByBucket[bucket]),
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
    budgetId = await getOrCreatePrivateBudgetId(supabase, parsedMonth.data);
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

  const supabase = getUserSupabase(c.get('authUser').accessToken);
  let budgetId: string;
  try {
    budgetId = await getOrCreatePrivateBudgetId(supabase, parsedMonth.data);
  } catch {
    return fail(c, 500, 'DB_ERROR', 'Could not create or load the monthly budget.');
  }

  const id = parsedBody.data.id;
  const values = {
    label: parsedBody.data.label,
    type: parsedBody.data.type,
    amount_pence: parsedBody.data.amountPence,
  };
  const row = { budget_id: budgetId, ...values };
  const query = id
    ? supabase.from('budget_income_entries').upsert(
      { id, ...row },
      { onConflict: 'id', ignoreDuplicates: true },
    )
    : supabase.from('budget_income_entries').insert(row);
  const columns = 'id, label, type, amount_pence';
  let { data, error } = await query.select(columns).maybeSingle();

  if (id && !data && !error) {
    // A client-supplied ID is reusable only within this monthly private budget.
    ({ data, error } = await supabase
      .from('budget_income_entries')
      .update(values)
      .eq('id', id)
      .eq('budget_id', budgetId)
      .select(columns)
      .maybeSingle());
  }

  if (error) {
    logDbError('budget_income_entries', error);
    if (error.code === 'PZ001') {
      return fail(c, 400, 'AMOUNT_TOO_LARGE', 'Total income exceeds the supported amount.');
    }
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
    if (error.code === 'PZ001') {
      return fail(c, 400, 'AMOUNT_TOO_LARGE', 'Total income exceeds the supported amount.');
    }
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
    budgetId = await getOrCreatePrivateBudgetId(supabase, parsedMonth.data);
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
    if (error.code === 'PZ001') {
      return fail(c, 400, 'AMOUNT_TOO_LARGE', 'Sub-pot allocations exceed the supported amount.');
    }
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
    if (bucketId !== pot.bucket_id) patch.bucket_id = bucketId;
  }

  const { data, error } = await supabase
    .from('budget_sub_pots')
    .update(patch)
    .eq('id', subPotId)
    .select('id, bucket_id, name, planned_amount_pence')
    .single();

  if (error) {
    logDbError('budget_sub_pots', error);
    if (error.code === 'PZ002') {
      return fail(c, 409, 'SUB_POT_IN_USE', 'A sub-pot with transactions cannot move to another bucket.');
    }
    if (error.code === 'PZ001') {
      return fail(c, 400, 'AMOUNT_TOO_LARGE', 'Sub-pot allocations exceed the supported amount.');
    }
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

