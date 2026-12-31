import { InfiniteQueryObserver, MutationObserver, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBudgetMutation } from '@/hooks/budget/useBudgetMutation';
import { useDebtMutations } from '@/hooks/debts/useDebtMutations';
import { useGoalMutations } from '@/hooks/goals/useGoalMutations';
import { useTransactionMutation } from '@/hooks/transactions/useTransactionMutation';
import { invalidateTransactionMonths } from '@/services/query/financialInvalidation';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import type { TransactionItem } from '@/services/transactions/transactionsService';
import { store, type RootState } from '@/store';
import { beginSession, clearAuth, selectFinancialSession, setAuthenticated } from '@/store/authSlice';
import { addIncomeEntry } from '@/store/budgetSlice';
import type { ISODate, Pence, YearMonth } from '@/types/budget.types';

// Exercise production hook options through real TanStack mutation observers.
// Only the React/provider bindings are replaced; mutation/cache logic is real.
vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useQueryClient: () => client,
    useMutation: (options: ConstructorParameters<typeof MutationObserver>[1]) => {
      const observer = new actual.MutationObserver(client, options);
      return new Proxy({}, {
        get: (_target, key) => key === 'mutateAsync'
          ? observer.mutate.bind(observer)
          : observer.getCurrentResult()[key as keyof ReturnType<typeof observer.getCurrentResult>],
      });
    },
  };
});
vi.mock('@/store/hooks', () => ({
  useAppSelector: (select: (state: RootState) => unknown) => select(store.getState()),
  useAppDispatch: () => store.dispatch,
}));
vi.mock('@/services/config/env', () => ({ getPublicConfig: () => ({ useMocks, apiBaseUrl: 'https://api.example.invalid' }) }));
vi.mock('@/services/auth/supabaseService', () => ({ getSupabaseClient: () => ({ auth: { getSession } }) }));

let client: QueryClient;
let useMocks = false;
const getSession = vi.fn();
const fetchMock = vi.fn();
const december = '2026-12' as YearMonth;
const january = '2027-01' as YearMonth;
const entry = { id: 'income-id', label: 'Salary', type: 'salary' as const, amount: 10000 as Pence };
const transaction = {
  id: 'transaction-id', description: 'Food', amountPence: 100 as Pence,
  transactionDate: '2026-12-01' as ISODate, month: december, bucket: null, subPotId: null,
} as TransactionItem;
const input = { description: 'Food', amountPence: 100 as Pence, transactionDate: '2027-01-01' as ISODate };

function signIn(userId = 'A') {
  store.dispatch(beginSession({ userId, recovery: false }));
  store.dispatch(setAuthenticated({ userId, email: null, displayName: userId, onboardingComplete: true }));
  getSession.mockResolvedValue({ data: { session: { user: { id: userId }, access_token: `token-${userId}` } }, error: null });
  return selectFinancialSession(store.getState())!;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((finish) => { resolve = finish; });
  return { promise, resolve };
}

beforeEach(() => {
  useMocks = false;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  store.dispatch(clearAuth());
  getSession.mockReset();
  fetchMock.mockReset().mockResolvedValue(Response.json({ ok: true, data: {} }));
  vi.stubGlobal('fetch', fetchMock);
  signIn();
});

afterEach(() => {
  client.clear();
  vi.unstubAllGlobals();
});

describe('financial mutation ownership', () => {
  it('keeps every real budget write out of Redux and refreshes only its month', async () => {
    const session = selectFinancialSession(store.getState());
    store.dispatch(addIncomeEntry(entry));
    const draft = store.getState().budget;
    const key = financialQueryKey(session, false, 'dashboard-budget', december);
    const nextKey = financialQueryKey(session, false, 'dashboard-budget', january);
    const pot = { id: 'pot-id', bucket: 'needs' as const, name: 'Rent', plannedAmount: 100 as Pence, transactionCount: 0 };
    const mutation = useBudgetMutation();
    const writes: Parameters<typeof mutation.save>[1][] = [
      { kind: 'split', percentages: draft.percentages },
      { kind: 'createIncome', entry }, { kind: 'updateIncome', entry }, { kind: 'deleteIncome', id: entry.id },
      { kind: 'createSubPot', pot }, { kind: 'updateSubPot', pot }, { kind: 'deleteSubPot', id: pot.id },
    ];
    for (const write of writes) {
      client.setQueryData(key, { persisted: true });
      client.setQueryData(nextKey, { next: true });
      fetchMock.mockResolvedValueOnce(Response.json({ ok: true, data: { ...entry, ...pot } }));
      await mutation.save(december, write);
      expect(store.getState().budget).toBe(draft);
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
      expect(client.getQueryState(nextKey)?.isInvalidated).toBe(false);
    }
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });

  it('does not retry a failed budget write or change the draft/cache', async () => {
    const session = selectFinancialSession(store.getState());
    const key = financialQueryKey(session, false, 'dashboard-budget', december);
    client.setQueryData(key, { persisted: true });
    store.dispatch(addIncomeEntry(entry));
    const draft = store.getState().budget;
    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    await expect(useBudgetMutation().save(december, { kind: 'updateIncome', entry })).rejects.toThrow('Offline');
    expect(store.getState().budget).toBe(draft);
    expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('writes mock edits only to the client workspace, without a token or API request', async () => {
    useMocks = true;
    await useBudgetMutation().save(december, { kind: 'createIncome', entry });
    expect(store.getState().budget.incomeEntries).toEqual([entry]);
    expect(getSession).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects duplicate submissions before the first request completes', async () => {
    const response = deferred<Response>();
    fetchMock.mockReturnValueOnce(response.promise);
    const mutation = useBudgetMutation();
    const first = mutation.save(december, { kind: 'deleteIncome', id: entry.id });
    await expect(mutation.save(december, { kind: 'deleteIncome', id: entry.id })).rejects.toThrow('already being saved');
    response.resolve(Response.json({ ok: true, data: {} }));
    await first;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects an old callback after switching sessions and leaves the new cache alone', async () => {
    const response = deferred<Response>();
    const started = deferred<void>();
    fetchMock.mockImplementationOnce(() => { started.resolve(); return response.promise; });
    const pending = useBudgetMutation().save(december, { kind: 'deleteIncome', id: entry.id });
    const result = pending.catch((error: unknown) => error);
    await started.promise;
    const session = signIn('B');
    const key = financialQueryKey(session, false, 'dashboard-budget', december);
    client.setQueryData(key, { owner: 'B' });
    response.resolve(Response.json({ ok: true, data: {} }));
    expect(await result).toMatchObject({ status: 401 });
    expect(client.getQueryState(key)?.isInvalidated).toBe(false);
  });
});

describe('targeted transaction invalidation', () => {
  it('refreshes both transaction months, all-month lists and budget actuals after a date edit', async () => {
    const session = selectFinancialSession(store.getState());
    const keys = [
      financialQueryKey(session, false, 'dashboard-budget', december),
      financialQueryKey(session, false, 'dashboard-budget', january),
      financialQueryKey(session, false, 'transactions', december, '', 'all', 5, 0),
      financialQueryKey(session, false, 'transactions-infinite', january, 'Food', 'needs', 20),
      financialQueryKey(session, false, 'transactions-infinite', 'all', '', 'all', 20),
    ];
    const untouched = [
      financialQueryKey(session, false, 'transactions', '2026-11'),
      financialQueryKey(session, false, 'dashboard-budget', '2026-11'),
      financialQueryKey(session, true, 'transactions', december),
      financialQueryKey({ userId: 'B', generation: 999 }, false, 'transactions', december),
      financialQueryKey({ userId: 'A', generation: -1 }, false, 'transactions', december),
      financialQueryKey(session, false, 'goals'),
    ];
    for (const key of [...keys, ...untouched]) client.setQueryData(key, { cached: true });
    fetchMock.mockResolvedValueOnce(Response.json({ ok: true, data: { ...transaction, ...input, month: january } }));
    await useTransactionMutation().save({ kind: 'update', previous: transaction, input });
    for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    for (const key of untouched) expect(client.getQueryState(key)?.isInvalidated).toBe(false);
  });

  it('refreshes the created month and preserves the explicit mock write guard', async () => {
    const session = selectFinancialSession(store.getState());
    const key = financialQueryKey(session, false, 'dashboard-budget', january);
    client.setQueryData(key, {});
    fetchMock.mockResolvedValueOnce(Response.json({ ok: true, data: { ...transaction, ...input, month: january } }));
    await useTransactionMutation().save({ kind: 'create', input });
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    useMocks = true;
    getSession.mockClear();
    fetchMock.mockClear();
    await expect(useTransactionMutation().save({ kind: 'create', input })).rejects.toThrow('unavailable in mock mode');
    expect(getSession).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes deleted transaction totals without invalidating another month', async () => {
    const session = selectFinancialSession(store.getState());
    const key = financialQueryKey(session, false, 'dashboard-budget', december);
    const nextKey = financialQueryKey(session, false, 'dashboard-budget', january);
    client.setQueryData(key, {});
    client.setQueryData(nextKey, {});
    await useTransactionMutation().save({ kind: 'delete', previous: transaction });
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(client.getQueryState(nextKey)?.isInvalidated).toBe(false);
  });

  it('does nothing when an invalidation belongs to an expired session', async () => {
    const old = selectFinancialSession(store.getState());
    const key = financialQueryKey(old, false, 'transactions', december);
    client.setQueryData(key, {});
    signIn();
    await invalidateTransactionMonths(client, old, false, [december]);
    expect(client.getQueryState(key)?.isInvalidated).toBe(false);
  });
});

describe('existing goal and debt mutations', () => {
  it('refreshes goal summaries and detail after a contribution', async () => {
    const session = selectFinancialSession(store.getState());
    const keys = ['goals', 'goals-detail'].map((_, index) => index
      ? financialQueryKey(session, false, 'goals', 'goal-id')
      : financialQueryKey(session, false, 'goals'));
    for (const key of keys) client.setQueryData(key, {});
    await useGoalMutations().contribute.mutateAsync({ goalId: 'goal-id', amountPence: 100 });
    for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it('resets mounted repayment pages as well as refreshing debt summaries and detail', async () => {
    const session = selectFinancialSession(store.getState());
    const pagesKey = financialQueryKey(session, false, 'debts', 'debt-id', 'repayments', 50, 50);
    client.setQueryData(pagesKey, { pages: [{ items: [{ id: 'old' }], total: 51 }], pageParams: [50] });
    const observer = new InfiniteQueryObserver(client, {
      queryKey: pagesKey, enabled: false, initialPageParam: 50,
      queryFn: async () => ({ items: [], total: 0 }), getNextPageParam: () => undefined,
    });
    const stop = observer.subscribe(() => { });
    const listKey = financialQueryKey(session, false, 'debts', 50);
    const detailKey = financialQueryKey(session, false, 'debts', 'debt-id');
    client.setQueryData(listKey, {});
    client.setQueryData(detailKey, {});
    await useDebtMutations().repay.mutateAsync({ debtId: 'debt-id', amountPence: 100, repaymentDate: '2026-12-01', description: null });
    expect(observer.getCurrentResult().data).toBeUndefined();
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(detailKey)?.isInvalidated).toBe(true);
    stop();
  });
});
