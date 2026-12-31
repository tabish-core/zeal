import { BUCKET_ORDER, calculateBucketAmounts, DEFAULT_PERCENTAGES, type BucketKey } from './budgets.calculations.js';
import { readPence, toSafePence } from '../../lib/pence.js';
import { readFinancialRows } from '../../lib/readFinancialRows.js';
import { logDbError } from '../../lib/dbLog.js';
import { getUserSupabase } from '../../lib/supabase.js';

export async function getOrCreatePrivateBudgetId(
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

export async function loadBudget(supabase: ReturnType<typeof getUserSupabase>, userId: string, month: string) {
  const budgetResult = await supabase
    .from('budgets')
    .select('id, month')
    .eq('owner_user_id', userId)
    .eq('month', month)
    .maybeSingle();
  if (budgetResult.error) {
    logDbError('budgets', budgetResult.error);
    return { data: null, error: 'Could not load budget.' };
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
    return { data: null, error: 'Could not load budget spending.' };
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
    return {
      data: {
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
      }, error: null
    };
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
    return { data: null, error: 'Could not load income entries.' };
  }
  if (bucketResult.error) {
    logDbError('budget_buckets', bucketResult.error);
    return { data: null, error: 'Could not load bucket allocations.' };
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
      return { data: null, error: 'Could not load sub-pots.' };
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
      return { data: null, error: 'Could not load sub-pot usage.' };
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
  return {
    data: {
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
    }, error: null
  };
}
