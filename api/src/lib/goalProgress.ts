export interface GoalProgress {
  readonly savedAmountPence: number;
  readonly targetAmountPence: number;
  readonly percentageComplete: number;
}

export function calculateGoalProgress(
  targetAmountPence: number,
  contributionAmountsPence: readonly number[],
): GoalProgress {
  if (!Number.isSafeInteger(targetAmountPence) || targetAmountPence <= 0) {
    throw new RangeError('Target amount must be a positive safe integer.');
  }

  const saved = contributionAmountsPence.reduce((total, amount) => {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new RangeError('Contribution amounts must be positive safe integers.');
    }
    return total + BigInt(amount);
  }, 0n);
  if (saved > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Saved amount exceeds the supported range.');
  }

  const percentage = (saved * 100n) / BigInt(targetAmountPence);
  return {
    savedAmountPence: Number(saved),
    targetAmountPence,
    percentageComplete: Number(percentage > 100n ? 100n : percentage),
  };
}
