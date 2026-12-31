import { BUDGET_PERCENTAGE_TOTAL } from '@/constants/budget';
import { MAX_SAFE_INCOME_PENCE } from '@/services/budgetSplitResolver';
import type {
  BucketPercentage,
  BudgetBucket,
  BudgetPercentages,
  IncomeEntry,
  Pence,
  SubPot,
} from '@/types';

export const BUCKET_ORDER: readonly BudgetBucket[] = ['needs', 'wants', 'savings', 'debt'];

export interface SubPotSummary {
  readonly allocated: Pence;
  readonly remaining: Pence;
  readonly isOverAllocated: boolean;
  readonly ratio: number;
}

export interface PercentageValidation {
  readonly parsed: BudgetPercentages | null;
  readonly fieldErrors: Partial<Record<BudgetBucket, string>>;
  readonly total: number;
  readonly remaining: number;
  readonly totalError: string | null;
}

export function calculateTotalIncome(entries: readonly IncomeEntry[]): {
  total: Pence;
  exceedsMax: boolean;
} {
  let sum = 0n;
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.amount) || entry.amount <= 0) {
      throw new RangeError('Income entries must be positive safe integers.');
    }
    sum += BigInt(entry.amount);
  }
  if (sum > BigInt(MAX_SAFE_INCOME_PENCE)) {
    return { total: MAX_SAFE_INCOME_PENCE, exceedsMax: true };
  }
  return { total: Number(sum) as Pence, exceedsMax: false };
}

export function validatePercentages(
  inputs: Record<BudgetBucket, string>,
): PercentageValidation {
  const parsed = {} as Record<BudgetBucket, BucketPercentage>;
  const fieldErrors: Partial<Record<BudgetBucket, string>> = {};
  let total = 0;
  let hasFieldError = false;

  for (const bucket of BUCKET_ORDER) {
    const raw = inputs[bucket].trim();
    if (raw === '' || !/^\d+$/.test(raw)) {
      fieldErrors[bucket] = 'Enter a whole number between 0 and 100.';
      hasFieldError = true;
      continue;
    }
    const value = Number(raw);
    if (value < 0 || value > BUDGET_PERCENTAGE_TOTAL) {
      fieldErrors[bucket] = 'Enter a whole number between 0 and 100.';
      hasFieldError = true;
      continue;
    }
    parsed[bucket] = value as BucketPercentage;
    total += value;
  }

  const remaining = BUDGET_PERCENTAGE_TOTAL - total;
  let totalError: string | null = null;
  if (!hasFieldError && total !== BUDGET_PERCENTAGE_TOTAL) {
    totalError =
      remaining > 0
        ? `Percentages total ${total}%. Add ${remaining}% to reach 100%.`
        : `Percentages total ${total}%. Reduce by ${Math.abs(remaining)}% to reach 100%.`;
  }

  return {
    parsed: hasFieldError || totalError !== null ? null : (parsed as BudgetPercentages),
    fieldErrors,
    total,
    remaining,
    totalError,
  };
}

export function calculateSubPotSummary(
  bucketAmount: Pence,
  subPots: readonly SubPot[],
): SubPotSummary {
  let total = 0n;
  for (const pot of subPots) {
    if (!Number.isSafeInteger(pot.plannedAmount) || pot.plannedAmount < 0) {
      throw new RangeError('Sub-pot amounts must be non-negative safe integers.');
    }
    total += BigInt(pot.plannedAmount);
  }
  const sum = Number(total);
  if (!Number.isSafeInteger(sum)) {
    throw new RangeError('Sub-pot total exceeds the supported range.');
  }
  const remaining = bucketAmount - sum;
  const ratio = bucketAmount > 0 ? Math.min(1, sum / bucketAmount) : sum > 0 ? 1 : 0;

  return {
    allocated: sum as Pence,
    remaining: remaining as Pence,
    isOverAllocated: remaining < 0,
    ratio,
  };
}

export function canDeleteSubPot(subPot: SubPot): boolean {
  return subPot.transactionCount === 0;
}

