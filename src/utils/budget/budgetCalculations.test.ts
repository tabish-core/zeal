import { describe, expect, it } from 'vitest';
import { BUCKET_ORDER } from '@/constants/budget';
import { calendarDateMonth } from '@/utils/date';
import { formatPenceInput, parseSignedGbpToPence } from '@/utils/moneyFormat';
import type { BudgetPercentages, IncomeEntry, Pence, SubPot } from '@/types/budget.types';
import { calculateSubPotSummary, calculateTotalIncome, canDeleteSubPot, validatePercentages } from './budgetCalculations';
import { resolveBudgetSplit } from './budgetSplitResolver';

describe('income totals', () => {
  it('sums salary and one-off entries in integer pence', () => {
    const entries: IncomeEntry[] = [
      { id: '1', label: 'Salary', type: 'salary', amount: 250000 as IncomeEntry['amount'] },
      { id: '2', label: 'Bonus', type: 'one_off', amount: 4999 as IncomeEntry['amount'] },
    ];
    const result = calculateTotalIncome(entries);
    expect(result.total).toBe(254999);
    expect(result.exceedsMax).toBe(false);
  });

  it('reports totals above the safe maximum', () => {
    const entries: IncomeEntry[] = [
      {
        id: '1',
        label: 'Lottery',
        type: 'one_off',
        amount: Number.MAX_SAFE_INTEGER as IncomeEntry['amount'],
      },
    ];
    entries.push({ ...entries[0], id: 'extra', amount: 1 as IncomeEntry['amount'] });
    expect(calculateTotalIncome(entries).exceedsMax).toBe(true);
  });
});

describe('percentage validation', () => {
  it('accepts a split totalling exactly 100%', () => {
    const result = validatePercentages({ needs: '50', wants: '20', savings: '20', debt: '10' });
    expect(result.parsed).toEqual({ needs: 50, wants: 20, savings: 20, debt: 10 });
    expect(result.totalError).toBeNull();
  });

  it('rejects splits that do not total 100% without partial application', () => {
    const result = validatePercentages({ needs: '40', wants: '20', savings: '20', debt: '10' });
    expect(result.parsed).toBeNull();
    expect(result.totalError).not.toBeNull();
  });
});

describe('sub-pot deletion guard', () => {
  it('blocks deletion only when transactions reference the pot', () => {
    const clean: SubPot = {
      id: 'pot-1',
      bucket: 'needs',
      name: 'Rent',
      plannedAmount: 0 as SubPot['plannedAmount'],
      transactionCount: 0,
    };
    const referenced: SubPot = { ...clean, transactionCount: 3 };
    expect(canDeleteSubPot(clean)).toBe(true);
    expect(canDeleteSubPot(referenced)).toBe(false);
  });
});

describe('bucket order contract', () => {
  it('keeps the four fixed buckets', () => {
    expect([...BUCKET_ORDER]).toEqual(['needs', 'wants', 'savings', 'debt']);
  });
});

describe('financial previews', () => {
  it('uses the same nonnegative two-penny allocation as the API', () => {
    const percentages = { needs: 25, wants: 25, savings: 25, debt: 25 } as BudgetPercentages;
    const result = resolveBudgetSplit(2 as Pence, percentages);
    expect(Object.values(result.buckets).map((bucket) => bucket.amount)).toEqual([0, 0, 1, 1]);
  });

  it('reports fixed sub-pot amounts exactly, including over-planning and a zero bucket', () => {
    const pot = { plannedAmount: 2 as Pence } as SubPot;
    expect(calculateSubPotSummary(0 as Pence, [pot])).toEqual({
      allocated: 2, remaining: -2, isOverAllocated: true, ratio: 1,
    });
    expect(calculateSubPotSummary(0 as Pence, []).ratio).toBe(0);
    expect(() => calculateSubPotSummary(0 as Pence, [
      { ...pot, plannedAmount: Number.MAX_SAFE_INTEGER as Pence }, pot,
    ])).toThrow(RangeError);
  });

  it('derives the month only from a real calendar date', () => {
    expect(calendarDateMonth('2028-02-29')).toBe('2028-02');
    expect(calendarDateMonth('2027-02-29')).toBeNull();
    expect(calendarDateMonth('2028-03')).toBeNull();
  });

  it('round-trips the largest signed amounts through transaction edit inputs', () => {
    for (const amount of [Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER]) {
      expect(parseSignedGbpToPence(formatPenceInput(amount)).pence).toBe(amount);
    }
    expect(parseSignedGbpToPence('90071992547409.92').pence).toBeNull();
  });
});