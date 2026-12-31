import { logDbError } from '../../lib/dbLog.js';
import type { DbClient } from '../../lib/supabase.js';
import type { SubPotScope } from './subPotScope.js';

export async function getSubPotAccess(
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
