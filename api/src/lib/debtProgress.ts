export interface DebtProgress {
  readonly originalAmountPence: number;
  readonly totalRepaidPence: number;
  readonly outstandingPence: number;
  readonly percentageRepaid: number;
}

export function calculateDebtProgress(
  originalAmountPence: number,
  totalRepaymentsPence: bigint | number,
): DebtProgress {
  if (!Number.isSafeInteger(originalAmountPence) || originalAmountPence <= 0) {
    throw new RangeError('Original amount must be a positive safe integer.');
  }
  const total = typeof totalRepaymentsPence === 'bigint'
    ? totalRepaymentsPence
    : Number.isSafeInteger(totalRepaymentsPence) && totalRepaymentsPence >= 0
      ? BigInt(totalRepaymentsPence)
      : -1n;
  if (total < 0n) throw new RangeError('Total repayments must be a non-negative safe integer.');

  const original = BigInt(originalAmountPence);
  const paid = total > original ? original : total;
  return {
    originalAmountPence,
    totalRepaidPence: Number(paid),
    outstandingPence: Number(original - paid),
    percentageRepaid: Number((paid * 100n) / original),
  };
}
