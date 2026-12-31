export type BudgetBucket = 'needs' | 'wants' | 'savings' | 'debt';

export interface SubPotScope {
  readonly month: string;
  readonly bucket: BudgetBucket;
}

export function isSubPotCompatible(
  scope: SubPotScope,
  month: string,
  bucket: BudgetBucket | null,
): boolean {
  return scope.month === month && scope.bucket === bucket;
}