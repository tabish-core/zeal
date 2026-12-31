import type { BucketPercentage, BudgetPercentages, BudgetBucket } from '@/types/budget.types';

export const BUDGET_PERCENTAGE_TOTAL = 100 as const;

/** Initial default split (20/10/20/50). User-customisable; not fixed calculation values. */
export const DEFAULT_BUDGET_PERCENTAGES: BudgetPercentages = {
  savings: 20 as BucketPercentage,
  debt: 10 as BucketPercentage,
  wants: 20 as BucketPercentage,
  needs: 50 as BucketPercentage,
};

export const BUCKET_ORDER: readonly BudgetBucket[] = ['needs', 'wants', 'savings', 'debt'];
