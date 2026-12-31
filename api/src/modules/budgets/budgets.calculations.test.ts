import { describe, expect, it } from 'vitest';
import { calculateBucketAmounts } from './budgets.calculations.js';

const equal = { needs: 25, wants: 25, savings: 25, debt: 25 };

describe('budget allocation', () => {
  it('uses the approved tie order when the largest bucket cannot absorb the deduction', () => {
    expect(calculateBucketAmounts(2, equal)).toEqual({ needs: 0, wants: 0, savings: 1, debt: 1 });
  });

  it('preserves the largest bucket remainder rule when it can absorb the adjustment', () => {
    expect(calculateBucketAmounts(1, equal)).toEqual({ needs: 1, wants: 0, savings: 0, debt: 0 });
    expect(calculateBucketAmounts(6, equal)).toEqual({ needs: 0, wants: 2, savings: 2, debt: 2 });
  });

  it.each([0, 1, 2, 3, 49, 99, 100, Number.MAX_SAFE_INTEGER])('allocates exactly %i pence', (income) => {
    const amounts = Object.values(calculateBucketAmounts(income, equal));
    expect(amounts.every((amount) => Number.isSafeInteger(amount) && amount >= 0)).toBe(true);
    expect(amounts.reduce((sum, amount) => sum + amount, 0)).toBe(income);
  });

  it.each([-1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1])('rejects income %s', (income) => {
    expect(() => calculateBucketAmounts(income, equal)).toThrow(RangeError);
  });

  it('rejects invalid percentages and totals', () => {
    expect(() => calculateBucketAmounts(0, { ...equal, debt: 24 })).toThrow(RangeError);
    expect(() => calculateBucketAmounts(10, { ...equal, debt: -1, savings: 51 })).toThrow(RangeError);
  });
});