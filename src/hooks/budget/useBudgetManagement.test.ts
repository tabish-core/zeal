import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_BUDGET_PERCENTAGES } from '@/constants/budget';
import type { BudgetRemoteSnapshot } from '@/utils/budget/budgetSnapshotMapper';
import { getCurrentUkMonth, shiftMonth } from '@/utils/date';
import { store, type RootState } from '@/store';
import { beginSession, clearAuth, setAuthenticated } from '@/store/authSlice';
import { addIncomeEntry } from '@/store/budgetSlice';
import type { BudgetPercentages, Pence, YearMonth } from '@/types/budget.types';

import { useBudgetManagement } from './useBudgetManagement';

// Minimal React state bindings let us call the production hook's event handlers
// and rerender it without installing a native renderer or a DOM dependency.
vi.mock('react', () => ({
  useState: (initial: unknown) => {
    const slot = cursor++;
    if (!(slot in state)) state[slot] = typeof initial === 'function' ? initial() : initial;
    return [state[slot], (value: unknown) => {
      state[slot] = typeof value === 'function' ? value(state[slot]) : value;
    }];
  },
  useRef: (initial: unknown) => {
    const slot = cursor++;
    if (!(slot in state)) state[slot] = { current: initial };
    return state[slot];
  },
  useMemo: (calculate: () => unknown) => calculate(),
}));
vi.mock('react-native', () => ({ Alert: { alert: (...args: unknown[]) => alert(...args) } }));
vi.mock('@/store/hooks', () => ({
  useAppSelector: (select: (state: RootState) => unknown) => select(store.getState()),
  useAppDispatch: () => store.dispatch,
}));
vi.mock('@/hooks/dashboard/useDashboardBudgetQuery', () => ({
  useDashboardBudgetQuery: (month: string) => ({
    data: snapshots.get(month), isLoading: false, error: null, isStale: false, dataUpdatedAt: 0, refetch: vi.fn(),
  })
}));
vi.mock('./useBudgetMutation', () => ({ useBudgetMutation: () => ({ save, isPending: pending }) }));
vi.mock('@/services/config/env', () => ({ getPublicConfig: () => ({ useMocks }) }));

let cursor = 0;
let state: Record<number, unknown> = {};
let pending = false;
let useMocks = false;
const snapshots = new Map<string, BudgetRemoteSnapshot>();
const save = vi.fn();
const alert = vi.fn();
const month = getCurrentUkMonth();
const entry = { id: 'salary', label: 'Salary', type: 'salary' as const, amount: 10000 as Pence };

function snapshot(selectedMonth: string, total = 10000): BudgetRemoteSnapshot {
  return {
    budgetId: 'budget', month: selectedMonth as YearMonth, hasBudget: true,
    incomeEntries: [entry], percentages: DEFAULT_BUDGET_PERCENTAGES, subPots: [],
    totalIncomePence: total, totalSpentPence: 0, remainingPence: total,
    bucketSummaries: (['needs', 'wants', 'savings', 'debt'] as const).map((bucket) => ({
      bucket, percentage: DEFAULT_BUDGET_PERCENTAGES[bucket], plannedPence: total / 100 * DEFAULT_BUDGET_PERCENTAGES[bucket], spentPence: 0, remainingPence: 0,
    })),
  };
}

function BudgetHarness() {
  return useBudgetManagement();
}

function renderBudget() {
  cursor = 0;
  return BudgetHarness();
}

beforeEach(() => {
  state = {};
  pending = false;
  useMocks = false;
  snapshots.clear();
  snapshots.set(month, snapshot(month));
  save.mockReset().mockResolvedValue(undefined);
  alert.mockReset();
  store.dispatch(clearAuth());
  store.dispatch(beginSession({ userId: 'A', recovery: false }));
  store.dispatch(setAuthenticated({ userId: 'A', email: null, displayName: 'A', onboardingComplete: true }));
});

describe('budget form ownership', () => {
  it('keeps unsaved split inputs separate from refreshed persisted allocations', () => {
    renderBudget().viewProps.onStartEditSplit();
    renderBudget().viewProps.onChangePercentage('needs', '40');
    snapshots.set(month, { ...snapshot(month), percentages: { ...DEFAULT_BUDGET_PERCENTAGES, needs: 60, wants: 10 } as BudgetPercentages });
    const result = renderBudget();
    expect(result.viewProps.percentageInputs.needs).toBe('40');
    expect(result.viewProps.splitResult.buckets.needs.amount).toBe(5000);
    result.viewProps.onCancelSplit();
    renderBudget().viewProps.onStartEditSplit();
    expect(renderBudget().viewProps.percentageInputs.needs).toBe('60');
  });

  it('preserves income inputs and the request id after a failed save', async () => {
    renderBudget().viewProps.onStartAddIncome();
    renderBudget().viewProps.onUpdateIncomeForm({ label: 'My salary', amountInput: '123.45' });
    const original = renderBudget().viewProps.incomeForm;
    save.mockRejectedValueOnce(new Error('Offline'));
    renderBudget().viewProps.onSaveIncomeForm();
    await vi.waitFor(() => expect(renderBudget().saveError).toBe('Offline'));
    expect(renderBudget().viewProps.incomeForm).toEqual(original);
    renderBudget().viewProps.onSaveIncomeForm();
    await vi.waitFor(() => expect(renderBudget().viewProps.incomeForm).toBeNull());
    expect(save.mock.calls[0][1].entry.id).toBe(save.mock.calls[1][1].entry.id);
  });

  it('preserves split and sub-pot inputs on failure', async () => {
    renderBudget().viewProps.onStartEditSplit();
    save.mockRejectedValueOnce(new Error('Split failed'));
    renderBudget().viewProps.onSaveSplit();
    await vi.waitFor(() => expect(renderBudget().saveError).toBe('Split failed'));
    expect(renderBudget().viewProps.isEditingSplit).toBe(true);
    renderBudget().viewProps.onStartAddSubPot('needs');
    renderBudget().viewProps.onUpdateSubPotForm({ name: 'Rent', amountInput: '100' });
    const original = renderBudget().viewProps.subPotForm;
    save.mockRejectedValueOnce(new Error('Sub-pot failed'));
    renderBudget().viewProps.onSaveSubPotForm();
    await vi.waitFor(() => expect(renderBudget().saveError).toBe('Sub-pot failed'));
    expect(renderBudget().viewProps.subPotForm).toEqual(original);
  });

  it('does not show the previous month while the selected month has no result', () => {
    expect(renderBudget().viewProps.totalIncome).toBe(10000);
    renderBudget().viewProps.onNextMonth?.();
    snapshots.set(month, snapshot(month, 20000)); // The old request finishes late.
    expect(renderBudget().hasBudgetData).toBe(false);
    expect(renderBudget().viewProps.totalIncome).toBe(0);
    const next = shiftMonth(month, 1);
    snapshots.set(next, snapshot(next, 30000));
    expect(renderBudget().viewProps.totalIncome).toBe(30000);
  });

  it('ignores a delete confirmation from the previous month', () => {
    renderBudget().viewProps.onDeleteIncome(entry);
    const buttons = alert.mock.calls[0][2] as { onPress?: () => void }[];
    renderBudget().viewProps.onNextMonth?.();
    buttons[1].onPress?.();
    expect(save).not.toHaveBeenCalled();
  });

  it('uses Query for real budgets and the client workspace for mock budgets', () => {
    store.dispatch(addIncomeEntry({ ...entry, id: 'draft', amount: 500 as Pence }));
    expect(renderBudget().viewProps.totalIncome).toBe(10000);
    expect(renderBudget().viewProps.incomeEntries).toEqual([entry]);
    useMocks = true;
    // A disabled mock query can still have cached data. It cannot replace drafts.
    expect(renderBudget().viewProps.totalIncome).toBe(500);
    expect(renderBudget().viewProps.incomeEntries[0].id).toBe('draft');
  });

  it('derives saving state from the mutation and blocks month changes while pending', () => {
    pending = true;
    const first = renderBudget();
    expect(first.viewProps.saving).toBe(true);
    first.viewProps.onNextMonth?.();
    expect(renderBudget().viewProps.monthLabel).toBe(first.viewProps.monthLabel);
  });
});
