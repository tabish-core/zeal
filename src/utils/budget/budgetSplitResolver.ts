import { DEFAULT_BUDGET_PERCENTAGES } from '@/constants/budget';
import type { BucketPercentage, BudgetBucket, BudgetPercentages, Pence } from '@/types/budget.types';
import { calculateBucketAmounts } from '../../../api/src/modules/budgets/budgets.calculations';

export const MAX_SAFE_INCOME_PENCE = Number.MAX_SAFE_INTEGER as Pence;

export interface BucketAllocation {
  readonly bucket: BudgetBucket;
  readonly percentage: BucketPercentage;
  readonly amount: Pence;
}

export interface BudgetSplitResult {
  readonly totalIncome: Pence;
  readonly buckets: Record<BudgetBucket, BucketAllocation>;
}

export function resolveBudgetSplit(
  income: Pence,
  percentages: BudgetPercentages = DEFAULT_BUDGET_PERCENTAGES,
): BudgetSplitResult {
  const amounts = calculateBucketAmounts(income, percentages);

  return {
    totalIncome: income,
    buckets: {
      needs: { bucket: 'needs', percentage: percentages.needs, amount: amounts.needs as Pence },
      wants: { bucket: 'wants', percentage: percentages.wants, amount: amounts.wants as Pence },
      savings: { bucket: 'savings', percentage: percentages.savings, amount: amounts.savings as Pence },
      debt: { bucket: 'debt', percentage: percentages.debt, amount: amounts.debt as Pence },
    },
  };
}
