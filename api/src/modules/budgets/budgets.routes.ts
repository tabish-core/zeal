import { Hono } from 'hono';
import { z } from 'zod';

import { getOrCreatePrivateBudgetId, loadBudget } from './budgets.service.js';
import { monthParamSchema, splitSchema, incomeSchema, incomeUpdateSchema, subPotSchema, subPotUpdateSchema } from './budgets.schema.js';
import { BUCKET_ORDER, type BucketKey } from './budgets.calculations.js';
import { fail, ok } from '../../lib/response.js';
import { logDbError } from '../../lib/dbLog.js';
import { getUserSupabase } from '../../lib/supabase.js';
import { requireAuth, type AuthEnv } from '../../middleware/auth.js';

export const budgetsRouter = new Hono<AuthEnv>();

budgetsRouter.use('*', requireAuth);



budgetsRouter.get('/:month', async (c) => {
  const parsedMonth = monthParamSchema.safeParse(c.req.param('month'));
  if (!parsedMonth.success) {
    return fail(c, 400, 'INVALID_MONTH', 'Month must be in YYYY-MM format.');
  }

  const month = parsedMonth.data;
  const userId = c.get('authUser').id;
  const supabase = getUserSupabase(c.get('authUser').accessToken);

  const result = await loadBudget(supabase, userId, month);
  if (result.error !== null) return fail(c, 500, 'DB_ERROR', result.error);
  return ok(c, result.data);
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
