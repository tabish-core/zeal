import { describe, expect, it } from 'vitest';

import { calculateGoalProgress } from './goalProgress.js';

describe('calculateGoalProgress', () => {
  it('returns integer saved pence and whole percentage', () => {
    expect(calculateGoalProgress(10_000, [1_250, 2_500])).toEqual({
      savedAmountPence: 3_750,
      targetAmountPence: 10_000,
      percentageComplete: 37,
    });
  });

  it('caps progress at 100 percent while preserving saved amount', () => {
    expect(calculateGoalProgress(100, [70, 60])).toEqual({
      savedAmountPence: 130,
      targetAmountPence: 100,
      percentageComplete: 100,
    });
  });

  it('rejects non-positive or unsafe pence values', () => {
    expect(() => calculateGoalProgress(0, [])).toThrow(RangeError);
    expect(() => calculateGoalProgress(100, [Number.MAX_SAFE_INTEGER, 1])).toThrow(RangeError);
  });
});
