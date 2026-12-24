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
  const amounts = { needs: 0, wants: 0, savings: 0, debt: 0 };
  let allocated = 0;
  let largest: BucketKey = 'needs';

  for (const bucket of BUCKET_ORDER) {
    if (percentages[bucket] > percentages[largest]) {
      largest = bucket;
    }
    const rounded = Math.round((incomePence * percentages[bucket]) / 100);
    amounts[bucket] = rounded;
    allocated += rounded;
  }

  const remainder = incomePence - allocated;
  if (remainder !== 0) {
    amounts[largest] += remainder;
  }

  return amounts;
}

