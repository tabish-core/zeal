import { describe, expect, it } from 'vitest';
import type { Pence } from '@/types/budget.types';
import {
  exceedsMaxIncome,
  formatGbp,
  parseGbpToPence,
  parseSignedGbpToPence,
} from './moneyFormat';

describe('money formatting', () => {
  it('formats exact pence as GBP with two decimals', () => {
    expect(formatGbp(0 as Pence)).toBe('£0.00');
    expect(formatGbp(1250 as Pence)).toBe('£12.50');
    expect(formatGbp(5 as Pence)).toBe('£0.05');
    expect(formatGbp(123456 as Pence)).toBe('£1,234.56');
  });

  it('renders refunds with a leading minus', () => {
    expect(formatGbp(-1250 as Pence)).toBe('-£12.50');
  });

  it('compacts large values instead of printing unwieldy figures', () => {
    expect(formatGbp(1_234_567_89 as Pence)).toBe('£1.23M');
    expect(formatGbp(2_500_000_00 as Pence)).toBe('£2.5M');
  });
});

describe('amount parsing', () => {
  it('parses non-negative input for budget amounts', () => {
    expect(parseGbpToPence('12.5')).toEqual({ pence: 1250, error: null });
    expect(parseGbpToPence('£1,234.56')).toEqual({ pence: 123456, error: null });
    expect(parseGbpToPence('0.1')).toEqual({ pence: 10, error: null });
  });

  it('rejects malformed budget amounts with an error message', () => {
    expect(parseGbpToPence('abc').error).not.toBeNull();
    expect(parseGbpToPence('12.345').error).not.toBeNull();
    expect(parseGbpToPence('-5').error).not.toBeNull();
  });

  it('parses signed transaction amounts including refunds', () => {
    expect(parseSignedGbpToPence('-12.50')).toEqual({ pence: -1250, error: null });
    expect(parseSignedGbpToPence('12.5')).toEqual({ pence: 1250, error: null });
    expect(parseSignedGbpToPence('')).toEqual({ pence: 0, error: null });
    expect(parseSignedGbpToPence('1.234').error).not.toBeNull();
  });

  it('flags income above the safe maximum', () => {
    expect(exceedsMaxIncome('99999999999999')).toBe(true);
    expect(exceedsMaxIncome('2500.00')).toBe(false);
    expect(exceedsMaxIncome('not-a-number')).toBe(false);
  });
});