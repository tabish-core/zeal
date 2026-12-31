import { describe, expect, it } from 'vitest';
import type { BudgetPercentages, IncomeEntry, SubPot } from '@/types/budget.types';
import {
  addIncomeEntry,
  addSubPot,
  hydrateBudget,
  removeIncomeEntry,
  removeSubPot,
  resetBudget,
  setPercentages,
  updateIncomeEntry,
  updateSubPot,
  budgetReducer,
} from './budgetSlice';

function makeState() {
  return budgetReducer(undefined, { type: '@@INIT' });
}

const validPercentages: BudgetPercentages = {
  needs: 50 as BudgetPercentages['needs'],
  wants: 20 as BudgetPercentages['wants'],
  savings: 20 as BudgetPercentages['savings'],
  debt: 10 as BudgetPercentages['debt'],
};

const salaryEntry: IncomeEntry = {
  id: 'inc-1',
  label: 'Salary',
  type: 'salary',
  amount: 250000 as IncomeEntry['amount'],
};

const rentPot: SubPot = {
  id: 'pot-1',
  bucket: 'needs',
  name: 'Rent',
  plannedAmount: 50000 as SubPot['plannedAmount'],
  transactionCount: 0,
};

describe('budget slice failed-write guards', () => {
  it('hydrates remote snapshots without touching recovery state', () => {
    const state = budgetReducer(makeState(), hydrateBudget({
      version: 1,
      incomeEntries: [salaryEntry],
      percentages: validPercentages,
      subPots: [rentPot],
    }));

    expect(state.hydrated).toBe(true);
    expect(state.recoveryError).toBeNull();
    expect(state.incomeEntries).toEqual([salaryEntry]);
    expect(state.subPots).toEqual([rentPot]);
  });

  it('ignores percentage updates that do not total 100%', () => {
    const before = makeState();
    const state = budgetReducer(before, setPercentages({
      needs: 60,
      wants: 20,
      savings: 20,
      debt: 10,
    } as unknown as BudgetPercentages));

    expect(state.percentages).toEqual(before.percentages);
  });

  it('ignores income writes with invalid amounts so failed submissions cannot corrupt state', () => {
    const seeded = budgetReducer(makeState(), addIncomeEntry(salaryEntry));
    const afterZero = budgetReducer(seeded, addIncomeEntry({
      ...salaryEntry,
      id: 'inc-zero',
      amount: 0 as IncomeEntry['amount'],
    }));
    expect(afterZero.incomeEntries.length).toBe(1);

    const afterNegativeUpdate = budgetReducer(afterZero, updateIncomeEntry({
      ...salaryEntry,
      amount: -5 as IncomeEntry['amount'],
    }));
    expect(afterNegativeUpdate.incomeEntries[0].amount).toBe(250000);
  });

  it('leaves state untouched when removing ids that were never written', () => {
    const seeded = budgetReducer(makeState(), addIncomeEntry(salaryEntry));
    const seededWithPot = budgetReducer(seeded, addSubPot(rentPot));

    const afterUnknownIncome = budgetReducer(seededWithPot, removeIncomeEntry('missing-id'));
    expect(afterUnknownIncome.incomeEntries.length).toBe(1);

    const afterUnknownPot = budgetReducer(afterUnknownIncome, removeSubPot('missing-pot'));
    expect(afterUnknownPot.subPots.length).toBe(1);
  });

  it('blocks sub-pot removal while transactions reference it', () => {
    const seeded = budgetReducer(makeState(), addSubPot(rentPot));
    const referenced = { ...rentPot, transactionCount: 2 };
    const updated = budgetReducer(seeded, updateSubPot({
      id: rentPot.id,
      name: rentPot.name,
      plannedAmount: rentPot.plannedAmount,
    }));
    const withReferences = {
      ...updated,
      subPots: [{ ...rentPot, transactionCount: 2 }],
    };

    const state = budgetReducer(withReferences, removeSubPot(rentPot.id));
    expect(state.subPots.length).toBe(1);
    expect((state.subPots[0] as SubPot).transactionCount).toBe(2);
    void referenced;
  });

  it('resets to defaults without losing hydrated flag', () => {
    const seeded = budgetReducer(makeState(), hydrateBudget({
      version: 1,
      incomeEntries: [salaryEntry],
      percentages: validPercentages,
      subPots: [rentPot],
    }));
    const state = budgetReducer(seeded, resetBudget());

    expect(state.incomeEntries).toEqual([]);
    expect(state.subPots).toEqual([]);
    expect(state.hydrated).toBe(true);
  });
});