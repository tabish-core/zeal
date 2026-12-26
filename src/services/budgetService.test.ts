import { describe, expect, it } from 'vitest';

import {
  BUCKET_ORDER,
  calculateTotalIncome,
  canDeleteSubPot,
  validatePercentages,
} from '@/services/budgetService';
import type { IncomeEntry, SubPot } from '@/types';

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
