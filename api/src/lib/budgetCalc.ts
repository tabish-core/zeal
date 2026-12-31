export type BucketKey = 'needs' | 'wants' | 'savings' | 'debt';

export const BUCKET_ORDER: readonly BucketKey[] = ['needs', 'wants', 'savings', 'debt'];

export const DEFAULT_PERCENTAGES: Record<BucketKey, number> = {
  needs: 50,
  wants: 20,
  savings: 20,
  debt: 10,
};

export function calculateBucketAmounts(
  incomePence: number,
  percentages: Record<BucketKey, number>,
): Record<BucketKey, number> {
  if (!Number.isSafeInteger(incomePence) || incomePence < 0) {
    throw new RangeError('Income must be a non-negative safe integer.');
  }
  if (BUCKET_ORDER.some((bucket) => !Number.isInteger(percentages[bucket]) || percentages[bucket] < 0 || percentages[bucket] > 100)
    || BUCKET_ORDER.reduce((total, bucket) => total + percentages[bucket], 0) !== 100) {
    throw new RangeError('Budget percentages must be whole numbers totalling 100%.');
  }

  return allocateByWeight(incomePence, percentages, 100n);
}

export function allocateByWeight(
  amount: number,
  weights: Record<BucketKey, number>,
  totalWeight: bigint,
): Record<BucketKey, number> {
  const amounts = { needs: 0, wants: 0, savings: 0, debt: 0 };
  if (totalWeight === 0n) return amounts;

  let remainder = BigInt(amount);
  const ordered = [...BUCKET_ORDER].sort((a, b) => weights[b] - weights[a]);

  for (const bucket of BUCKET_ORDER) {
    const weighted = BigInt(amount) * BigInt(weights[bucket]);
    const rounded = (weighted * 2n + totalWeight) / (totalWeight * 2n);
    amounts[bucket] = Number(rounded);
    remainder -= rounded;
  }

  // Put the remainder in the largest bucket. If it cannot absorb a deduction,
  // continue in descending weight order, with ties in the existing bucket order.
  for (const bucket of ordered) {
    const current = BigInt(amounts[bucket]);
    const adjustment = remainder < -current ? -current : remainder;
    amounts[bucket] = Number(current + adjustment);
    remainder -= adjustment;
    if (remainder === 0n) break;
  }

  return amounts;
}

