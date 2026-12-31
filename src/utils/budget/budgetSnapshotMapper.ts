import type { BudgetBucket, BudgetPercentages, IncomeEntry, IncomeType, Pence, SubPot, YearMonth } from '@/types/budget.types';

export interface BudgetRemoteSnapshot {
  readonly budgetId: string | null;
  readonly month: YearMonth;
  readonly hasBudget: boolean;
  readonly incomeEntries: readonly IncomeEntry[];
  readonly percentages: BudgetPercentages;
  readonly subPots: readonly SubPot[];
  readonly totalIncomePence: number;
  readonly totalSpentPence: number;
  readonly remainingPence: number;
  readonly bucketSummaries: readonly {
    readonly bucket: BudgetBucket;
    readonly percentage: number;
    readonly plannedPence: number;
    readonly spentPence: number;
    readonly remainingPence: number;
  }[];
}

interface ApiBucket {
  bucket: BudgetBucket;
  bucketId: string | null;
  percentage: number;
  plannedPence: number;
  spentPence: number;
  remainingPence: number;
  subPots: readonly {
    id: string;
    name: string;
    plannedAmountPence: number;
    transactionCount: number;
    bucketId: string;
  }[];
}

export interface ApiSnapshot {
  budgetId: string | null;
  month: string;
  hasBudget: boolean;
  totalIncomePence: number;
  totalSpentPence: number;
  unbucketedSpentPence: number;
  remainingPence: number;
  percentages: Record<BudgetBucket, number>;
  incomeEntries: readonly { id: string; label: string; type: IncomeType; amount: number }[];
  buckets: readonly ApiBucket[];
}

export function mapSnapshot(api: ApiSnapshot): BudgetRemoteSnapshot {
  const subPots: SubPot[] = [];
  for (const bucket of api.buckets) {
    for (const pot of bucket.subPots) {
      subPots.push({
        id: pot.id,
        bucket: bucket.bucket,
        name: pot.name,
        plannedAmount: pot.plannedAmountPence as Pence,
        transactionCount: pot.transactionCount,
      });
    }
  }

  return {
    budgetId: api.budgetId,
    month: api.month as YearMonth,
    hasBudget: api.hasBudget,
    incomeEntries: api.incomeEntries.map((entry) => ({
      id: entry.id,
      label: entry.label,
      type: entry.type,
      amount: entry.amount as Pence,
    })),
    percentages: api.percentages as BudgetPercentages,
    subPots,
    totalIncomePence: api.totalIncomePence,
    totalSpentPence: api.totalSpentPence,
    remainingPence: api.remainingPence,
    bucketSummaries: api.buckets.map((bucket) => ({
      bucket: bucket.bucket,
      percentage: bucket.percentage,
      plannedPence: bucket.plannedPence,
      spentPence: bucket.spentPence,
      remainingPence: bucket.remainingPence,
    })),
  };
}