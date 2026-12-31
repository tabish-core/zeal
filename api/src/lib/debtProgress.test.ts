import { describe, expect, it } from 'vitest';

import { calculateDebtProgress } from './debtProgress.js';

describe('calculateDebtProgress', () => {
  it('calculates paid amount, outstanding balance and whole percent', () => {
    expect(calculateDebtProgress(10_000, 2_500)).toEqual({
      originalAmountPence: 10_000,
      totalRepaidPence: 2_500,
      outstandingPence: 7_500,
      percentageRepaid: 25,
    });
  });

  it('prevents negative outstanding when repayments exceed the original amount', () => {
    expect(calculateDebtProgress(100, 150n)).toEqual({
      originalAmountPence: 100,
      totalRepaidPence: 100,
      outstandingPence: 0,
      percentageRepaid: 100,
    });
  });

  it('rejects non-positive or unsafe original amounts', () => {
    expect(() => calculateDebtProgress(0, 0)).toThrow(RangeError);
    expect(() => calculateDebtProgress(Number.MAX_SAFE_INTEGER + 1, 0)).toThrow(RangeError);
  });
});
