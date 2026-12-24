import { BUDGET_PERCENTAGE_TOTAL, DEFAULT_BUDGET_PERCENTAGES } from '@/constants/budget';
import type { BucketPercentage, BudgetBucket, BudgetPercentages, Pence } from '@/types';

const BUCKET_ORDER: readonly BudgetBucket[] = ['needs', 'wants', 'savings', 'debt'];

export const MAX_SAFE_INCOME_PENCE = Math.floor(
  Number.MAX_SAFE_INTEGER / BUDGET_PERCENTAGE_TOTAL,
) as Pence;

export interface BucketAllocation {
  readonly bucket: BudgetBucket;
  readonly percentage: BucketPercentage;
  readonly amount: Pence;
}

export interface BudgetSplitResult {
  readonly totalIncome: Pence;
  readonly buckets: Record<BudgetBucket, BucketAllocation>;
}

function assertValidIncome(income: Pence): void {
  if (!Number.isSafeInteger(income) || income < 0 || income > MAX_SAFE_INCOME_PENCE) {
    throw new Error(
      `Income must be a non-negative integer up to ${MAX_SAFE_INCOME_PENCE} pence.`,
    );
  }
}

function assertValidPercentages(percentages: BudgetPercentages): void {
  let total = 0;

  for (const bucket of BUCKET_ORDER) {
    const value = percentages[bucket];
    if (!Number.isInteger(value) || value < 0 || value > BUDGET_PERCENTAGE_TOTAL) {
      throw new Error(`Invalid percentage for ${bucket}: must be an integer between 0 and 100.`);
    }
    total += value;
  }

  if (total !== BUDGET_PERCENTAGE_TOTAL) {
    throw new Error(`Budget percentages must total ${BUDGET_PERCENTAGE_TOTAL}%, received ${total}%.`);
  }
}

function findLargestBucket(percentages: BudgetPercentages): BudgetBucket {
  let largest = BUCKET_ORDER[0];
  for (let i = 1; i < BUCKET_ORDER.length; i++) {
    const bucket = BUCKET_ORDER[i];
    if (percentages[bucket] > percentages[largest]) {
      largest = bucket;
    }
  }
  return largest;
}

export function resolveBudgetSplit(
  income: Pence,
  percentages: BudgetPercentages = DEFAULT_BUDGET_PERCENTAGES,
): BudgetSplitResult {
  assertValidIncome(income);
  assertValidPercentages(percentages);

  const amounts = {} as Record<BudgetBucket, number>;
  let allocated = 0;

  for (const bucket of BUCKET_ORDER) {
    const raw = (income * percentages[bucket]) / BUDGET_PERCENTAGE_TOTAL;
    const rounded = Math.round(raw);
    amounts[bucket] = rounded;
    allocated += rounded;
  }

  // Allocate any rounding remainder to the largest bucket so totals equal income.
  const remainder = income - allocated;
  if (remainder !== 0) {
    const largest = findLargestBucket(percentages);
    amounts[largest] += remainder;
  }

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

