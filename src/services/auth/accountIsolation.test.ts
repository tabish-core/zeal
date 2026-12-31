import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_BUDGET_PERCENTAGES } from '@/constants/budget';
import { createMockGoal, listMockGoals } from '@/mocks/goals';
import { readBudgetSnapshot } from '@/services/budget/budgetApiService';
import type { ApiSnapshot } from '@/utils/budget/budgetSnapshotMapper';
import { loadBudgetSnapshot, observeBudgetPersistence, saveBudgetSnapshot } from '@/services/budget/budgetPersistenceService';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { createTransaction, writeTransaction } from '@/services/transactions/transactionsService';
import { store } from '@/store';
import { clearAuth, selectFinancialSession, setOnboardingComplete, setPasswordRecovery } from '@/store/authSlice';
import { hydrateBudget, type BudgetDataSnapshot } from '@/store/budgetSlice';
import type { ISODate, Pence, YearMonth } from '@/types/budget.types';
import { resolveAuthRedirect } from '@/utils/resolveAuthRedirect';

import { subscribeToAuth } from './authBootstrapService';
import { fetchUserProfile, type UserProfile } from './authService';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
vi.mock('expo-secure-store', () => ({}));
vi.mock('./authService', () => ({ fetchUserProfile: vi.fn() }));
vi.mock('./supabaseService', () => ({ getSupabaseClient: () => ({ auth: { getSession } }) }));
vi.mock('@/services/config/env', () => ({
  getPublicConfig: () => ({ apiBaseUrl: 'https://api.example.invalid', useMocks }),
}));

const getSession = vi.fn();
let useMocks = false;
const profiles = vi.mocked(fetchUserProfile);
const month = '2026-12' as YearMonth;
const transaction = {
  description: 'Test transaction',
  amountPence: -100 as Pence,
  transactionDate: '2026-12-01' as ISODate,
  bucket: null,
};
const budget: BudgetDataSnapshot = {
  version: 1,
  incomeEntries: [{ id: 'salary', label: 'Account A salary', type: 'salary', amount: 10000 as Pence }],
  percentages: DEFAULT_BUDGET_PERCENTAGES,
  subPots: [],
};
const apiBudget: ApiSnapshot = {
  budgetId: 'budget-A',
  month,
  hasBudget: true,
  totalIncomePence: 10000,
  totalSpentPence: 0,
  unbucketedSpentPence: 0,
  remainingPence: 10000,
  percentages: budget.percentages,
  incomeEntries: budget.incomeEntries,
  buckets: [],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((finish, fail) => { resolve = finish; reject = fail; });
  return { promise, resolve, reject };
}

function requireFinancialSession() {
  const session = selectFinancialSession(store.getState());
  if (!session) throw new Error('Expected an authenticated financial session.');
  return session;
}

describe('mobile account isolation', () => {
  const storage = new Map<string, string>();
  let client: QueryClient;
  let stopAuth: () => void;
  let stopPersistence: () => void;
  let emit: (event: AuthChangeEvent, userId?: string, accessToken?: string) => void;

  function mountAuth() {
    return subscribeToAuth({
      onAuthStateChange(callback) {
        emit = (event, userId, accessToken = `token-${userId}`) => {
          const session: Session | null = userId ? {
            user: { id: userId, email: `${userId}@example.invalid`, app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '' },
            access_token: accessToken,
            refresh_token: `refresh-${userId}`,
            token_type: 'bearer',
            expires_in: 3600,
          } : null;
          getSession.mockResolvedValue({ data: { session }, error: null });
          void callback(event, session);
        };
        return { data: { subscription: { id: 'test', callback, unsubscribe: vi.fn() } } };
      },
    }, client);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    useMocks = false;
    profiles.mockReset().mockImplementation(async (id) => ({ id, displayName: id, currency: 'GBP' }));
    getSession.mockReset();
    storage.clear();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      }
    });
    store.dispatch(clearAuth());
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    stopPersistence = observeBudgetPersistence(false);
    stopAuth = mountAuth();
  });

  afterEach(() => {
    stopAuth();
    stopPersistence();
    client.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function signIn(id: string, event: AuthChangeEvent = 'SIGNED_IN') {
    emit(event, id);
    await vi.advanceTimersByTimeAsync(0);
    return requireFinancialSession();
  }

  it('erases A’s cache on logout and gives a new cache key to A on sign-in', async () => {
    const first = await signIn('A', 'INITIAL_SESSION');
    const apiKey = financialQueryKey(first, false, 'goals');
    const mockKey = financialQueryKey(first, true, 'goals');
    client.setQueryData(apiKey, ['A’s API goals']);
    client.setQueryData(mockKey, ['A’s mock goals']);
    client.setQueryData(['public'], 'public data');

    emit('SIGNED_OUT');
    expect(selectFinancialSession(store.getState())).toBeNull();
    expect(client.getQueryState(apiKey)).toBeUndefined();
    expect(client.getQueryState(mockKey)).toBeUndefined();
    expect(client.getQueryData(['public'])).toBe('public data');

    const next = await signIn('A');
    expect(financialQueryKey(next, false, 'goals')).not.toEqual(apiKey);
    expect(client.getQueryData(financialQueryKey(next, false, 'goals'))).toBeUndefined();
  });

  it('invalidates the old identity and budget synchronously on a direct account switch', async () => {
    const a = await signIn('A');
    const aKey = financialQueryKey(a, false, 'dashboard-budget', month);
    store.dispatch(hydrateBudget(budget));
    client.setQueryData(aKey, budget);
    createMockGoal({ name: 'A’s mock goal', targetAmountPence: 1000, targetDate: '2027-03-01' });

    emit('SIGNED_IN', 'B');
    expect(store.getState().auth.status).toBe('loading');
    expect(selectFinancialSession(store.getState())).toBeNull();
    expect(store.getState().budget.incomeEntries).toEqual([]);
    expect(client.getQueryState(aKey)).toBeUndefined();
    expect(listMockGoals()).toEqual([]);
    await vi.advanceTimersByTimeAsync(0);

    const bKey = financialQueryKey(requireFinancialSession(), false, 'dashboard-budget', month);
    expect(bKey).not.toEqual(aKey);
    expect(client.getQueryData(bKey)).toBeUndefined();
    expect(store.getState().budget.incomeEntries).toEqual([]);
  });

  it.each(['SIGNED_OUT', 'TOKEN_REFRESHED'] as const)('ignores a pending profile after session loss via %s', async (event) => {
    const profile = deferred<UserProfile>();
    profiles.mockReturnValueOnce(profile.promise);
    emit('INITIAL_SESSION', 'A');
    expect(profiles).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(0);
    expect(profiles).toHaveBeenCalledWith('A');

    emit(event);
    profile.resolve({ id: 'A', displayName: 'Old profile', currency: 'GBP' });
    await profile.promise;
    expect(store.getState().auth).toMatchObject({ status: 'unauthenticated', session: null, displayName: null });
  });

  it('applies only the current profile when requests finish out of order', async () => {
    const a = deferred<UserProfile>();
    profiles.mockReturnValueOnce(a.promise);
    emit('SIGNED_IN', 'A');
    await vi.advanceTimersByTimeAsync(0);
    await signIn('B');
    a.resolve({ id: 'A', displayName: 'Old profile', currency: 'GBP' });
    await a.promise;
    expect(store.getState().auth).toMatchObject({ status: 'authenticated', userId: 'B', displayName: 'B' });
  });

  it('deduplicates same-account events and preserves Redux, profile and cache on token refresh', async () => {
    const profile = deferred<UserProfile>();
    profiles.mockReturnValueOnce(profile.promise);
    emit('INITIAL_SESSION', 'A');
    await vi.advanceTimersByTimeAsync(0);
    emit('SIGNED_IN', 'A');
    emit('TOKEN_REFRESHED', 'A');
    profile.resolve({ id: 'A', displayName: 'Alex', currency: 'GBP' });
    await vi.advanceTimersByTimeAsync(0);

    const session = requireFinancialSession();
    const key = financialQueryKey(session, false, 'goals');
    client.setQueryData(key, ['original goals']);
    store.dispatch(hydrateBudget(budget));
    const previousBudget = store.getState().budget;
    emit('TOKEN_REFRESHED', 'A');
    await vi.advanceTimersByTimeAsync(0);

    expect(profiles).toHaveBeenCalledTimes(1);
    expect(requireFinancialSession()).toBe(session);
    expect(store.getState().auth.displayName).toBe('Alex');
    expect(store.getState().budget).toBe(previousBudget);
    expect(client.getQueryData(key)).toEqual(['original goals']);
  });

  it('suppresses a profile completion after auth subscription cleanup', async () => {
    const profile = deferred<UserProfile>();
    profiles.mockReturnValueOnce(profile.promise);
    emit('SIGNED_IN', 'A');
    await vi.advanceTimersByTimeAsync(0);
    stopAuth();
    profile.resolve({ id: 'A', displayName: 'Old profile', currency: 'GBP' });
    await profile.promise;
    expect(selectFinancialSession(store.getState())).toBeNull();
  });

  it('suspends protected state on cleanup and leaves the owned snapshot available for restoration', async () => {
    const a = await signIn('A');
    const key = financialQueryKey(a, false, 'dashboard-budget', month);
    client.setQueryData(key, budget);
    store.dispatch(hydrateBudget(budget));

    stopAuth();
    expect(selectFinancialSession(store.getState())).toBeNull();
    expect(store.getState().budget.incomeEntries).toEqual([]);
    expect(client.getQueryState(key)).toBeUndefined();
    expect(storage.has('zeal.budget.v1.api.A')).toBe(true);

    stopAuth = mountAuth();
    const restored = await signIn('A', 'INITIAL_SESSION');
    expect(restored.generation).toBeGreaterThan(a.generation);
    expect(store.getState().budget.incomeEntries).toEqual(budget.incomeEntries);
    expect(client.getQueryState(financialQueryKey(restored, false, 'dashboard-budget', month))).toBeUndefined();
  });

  it('cancels a real query’s HTTP signal and evicts its cache while an old response is pending', async () => {
    const a = await signIn('A');
    const key = financialQueryKey(a, false, 'dashboard-budget', month);
    const started = deferred<AbortSignal>();
    const response = deferred<Response>();
    vi.stubGlobal('fetch', vi.fn((_url, { signal }: RequestInit) => {
      if (signal) started.resolve(signal);
      return response.promise;
    }));
    const query = client.fetchQuery({ queryKey: key, queryFn: ({ signal }) => readBudgetSnapshot(month, a, signal) });
    const result = query.catch((error: unknown) => error);
    const signal = await started.promise;

    emit('SIGNED_OUT');
    expect(signal.aborted).toBe(true);
    await signIn('B');
    response.resolve(Response.json({ ok: true, data: apiBudget }));
    expect(await result).toBeInstanceOf(Error);
    expect(client.getQueryState(key)).toBeUndefined();
    expect(requireFinancialSession().userId).toBe('B');
  });

  it('rejects a successful old budget response even without query cancellation', async () => {
    const a = await signIn('A');
    const started = deferred<void>();
    const response = deferred<Response>();
    vi.stubGlobal('fetch', vi.fn(() => {
      started.resolve();
      return response.promise;
    }));
    const oldRead = readBudgetSnapshot(month, a).catch((error: unknown) => error);
    await started.promise;

    await signIn('B');
    response.resolve(Response.json({ ok: true, data: apiBudget }));
    expect(await oldRead).toMatchObject({ status: 401 });
    expect(store.getState().budget.incomeEntries).toEqual([]);
  });

  it('rejects a late financial mutation before its success callback can update the newer session', async () => {
    const a = await signIn('A');
    const started = deferred<string | null>();
    const response = deferred<BudgetDataSnapshot>();
    const onSuccess = vi.fn((snapshot: BudgetDataSnapshot) => store.dispatch(hydrateBudget(snapshot)));
    const oldWrite = writeTransaction(a, (token) => {
      started.resolve(token);
      return response.promise;
    }).then(onSuccess).catch((error: unknown) => error);
    expect(await started.promise).toBe('token-A');

    await signIn('B');
    response.resolve(budget);
    expect(await oldWrite).toMatchObject({ status: 401 });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(store.getState().budget.incomeEntries).toEqual([]);
  });

  it('rejects a token for a different account even before the auth event is delivered', async () => {
    const a = await signIn('A');
    getSession.mockResolvedValueOnce({ data: { session: { user: { id: 'B' }, access_token: 'B-token' } }, error: null });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(writeTransaction(a, (token) => createTransaction(transaction, token))).rejects.toMatchObject({ status: 401 });
    expect(fetch).not.toHaveBeenCalled();
    expect(selectFinancialSession(store.getState())).toBeNull();
  });

  it('clears the financial session, cache, and snapshot when SDK storage is empty without an auth event', async () => {
    const a = await signIn('A');
    const key = financialQueryKey(a, false, 'dashboard-budget', month);
    client.setQueryData(key, budget);
    saveBudgetSnapshot(a, false, budget);
    getSession.mockResolvedValueOnce({ data: { session: null }, error: null });

    await expect(readBudgetSnapshot(month, a)).rejects.toMatchObject({ status: 401 });
    expect(store.getState().auth.generation).toBeGreaterThan(a.generation);
    expect(selectFinancialSession(store.getState())).toBeNull();
    expect(client.getQueryState(key)).toBeUndefined();
    expect(storage.has('zeal.budget.v1.api.A')).toBe(false);
  });

  it('replaces a late transaction failure after A switches to B and back to A', async () => {
    const a = await signIn('A');
    const key = financialQueryKey(a, false, 'transactions', month);
    client.setQueryData(key, ['Old transactions']);
    const started = deferred<void>();
    const response = deferred<Response>();
    vi.stubGlobal('fetch', vi.fn(() => {
      started.resolve();
      return response.promise;
    }));
    const oldWrite = writeTransaction(a, (token) => createTransaction(transaction, token))
      .catch((error: unknown) => error);
    await started.promise;

    await signIn('B');
    const current = await signIn('A');
    response.reject(new Error('Old transaction failed'));

    expect(await oldWrite).toMatchObject({ status: 401, message: 'Your session changed. Please try again.' });
    expect(current).not.toBe(a);
    expect(client.getQueryState(key)).toBeUndefined();
    expect(client.getQueryData(financialQueryKey(current, false, 'transactions', month))).toBeUndefined();
  });

  it('allows a pending authenticated read to finish after same-account refresh', async () => {
    const a = await signIn('A');
    const started = deferred<void>();
    const response = deferred<Response>();
    const fetch = vi.fn((_url: string, { headers }: RequestInit) => {
      expect(headers).toMatchObject({ Authorization: 'Bearer token-A' });
      started.resolve();
      return response.promise;
    });
    vi.stubGlobal('fetch', fetch);
    const read = readBudgetSnapshot(month, a);
    await started.promise;

    emit('TOKEN_REFRESHED', 'A', 'refreshed-token-A');
    response.resolve(Response.json({ ok: true, data: apiBudget }));

    await expect(read).resolves.toMatchObject({ incomeEntries: budget.incomeEntries });
    expect(requireFinancialSession()).toBe(a);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reports mock transaction writes without requesting a token or calling the API', async () => {
    const a = await signIn('A');
    useMocks = true;
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    expect(() => writeTransaction(a, (token) => createTransaction(transaction, token)))
      .toThrow('Transaction changes are unavailable in mock mode.');
    expect(getSession).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('never loads a legacy snapshot or a snapshot owned by another account or mode', async () => {
    const raw = JSON.stringify(budget);
    storage.set('zeal.budget.v1', raw);
    storage.set('zeal.budget.v1.api.A', raw);
    storage.set('zeal.budget.v1.mock.B', raw);
    const b = await signIn('B', 'INITIAL_SESSION');

    expect(store.getState().budget.incomeEntries).toEqual([]);
    expect(loadBudgetSnapshot(b, true).snapshot).toEqual(budget);
    expect(storage.get('zeal.budget.v1')).toBe(raw);
    expect(storage.get('zeal.budget.v1.api.A')).toBe(raw);
  });

  it('restores a scoped snapshot and refuses a delayed write after logout and same-account sign-in', async () => {
    const raw = JSON.stringify(budget);
    storage.set('zeal.budget.v1.api.A', raw);
    const a = await signIn('A', 'INITIAL_SESSION');
    expect(store.getState().budget.incomeEntries).toEqual(budget.incomeEntries);
    const finish = deferred<BudgetDataSnapshot>();
    const pendingWrite = finish.promise.then((snapshot) => saveBudgetSnapshot(a, false, snapshot));

    emit('SIGNED_OUT');
    expect(store.getState().budget.incomeEntries).toEqual([]);
    expect(storage.has('zeal.budget.v1.api.A')).toBe(false);
    await signIn('A');
    const currentValue = storage.get('zeal.budget.v1.api.A');
    finish.resolve(budget);
    await pendingWrite;
    expect(storage.get('zeal.budget.v1.api.A')).toBe(currentValue);
    expect(store.getState().budget.incomeEntries).toEqual([]);
  });

  it('drops a known account snapshot when session restoration ends before the profile resolves', async () => {
    storage.set('zeal.budget.v1.api.A', JSON.stringify(budget));
    const profile = deferred<UserProfile>();
    profiles.mockReturnValueOnce(profile.promise);
    emit('INITIAL_SESSION', 'A');
    await vi.advanceTimersByTimeAsync(0);
    emit('SIGNED_OUT');
    expect(storage.has('zeal.budget.v1.api.A')).toBe(false);
    expect(store.getState().budget.incomeEntries).toEqual([]);
  });

  it('cleans both snapshot modes on session loss with the hydration observer unmounted', async () => {
    const raw = JSON.stringify(budget);
    const a = await signIn('A');
    saveBudgetSnapshot(a, false, budget);
    saveBudgetSnapshot(a, true, budget);
    storage.set('zeal.budget.v1', raw);
    stopPersistence();

    emit('TOKEN_REFRESHED');
    expect(storage.has('zeal.budget.v1.api.A')).toBe(false);
    expect(storage.has('zeal.budget.v1.mock.A')).toBe(false);
    expect(storage.get('zeal.budget.v1')).toBe(raw);
  });

  it('blocks a retained snapshot when deleting and overwriting it fail, and still cleans the other mode', async () => {
    const apiKey = 'zeal.budget.v1.api.A';
    const mockKey = 'zeal.budget.v1.mock.A';
    const raw = JSON.stringify(budget);
    const a = await signIn('A');
    saveBudgetSnapshot(a, false, budget);
    saveBudgetSnapshot(a, true, budget);
    vi.spyOn(window.localStorage, 'removeItem').mockImplementation((key) => {
      if (key === apiKey) throw new Error('Storage rejected removal.');
      storage.delete(key);
    });
    const write = vi.spyOn(window.localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === apiKey) throw new Error('Storage rejected the write.');
      storage.set(key, value);
    });

    emit('SIGNED_OUT');
    expect(storage.get(apiKey)).toBe(raw);
    expect(storage.has(mockKey)).toBe(false);
    write.mockRestore();
    const current = await signIn('A');
    expect(store.getState().budget.incomeEntries).toEqual([]);
    expect(loadBudgetSnapshot(current, false).snapshot?.incomeEntries ?? []).toEqual([]);
  });

  it('clears protected memory on same-account recovery and restores only the owned snapshot afterward', async () => {
    const a = await signIn('A');
    const key = financialQueryKey(a, false, 'dashboard-budget', month);
    client.setQueryData(key, budget);
    store.dispatch(hydrateBudget(budget));

    emit('PASSWORD_RECOVERY', 'A');
    expect(selectFinancialSession(store.getState())).toBeNull();
    expect(client.getQueryState(key)).toBeUndefined();
    expect(store.getState().budget.incomeEntries).toEqual([]);

    store.dispatch(setPasswordRecovery(false));
    expect(requireFinancialSession()).not.toBe(a);
    expect(store.getState().budget.incomeEntries).toEqual(budget.incomeEntries);
  });

  it('keeps recovery isolated across auth events and resumes the existing onboarding redirects', async () => {
    profiles.mockRejectedValueOnce(new Error('Profile request failed'));
    emit('PASSWORD_RECOVERY', 'B');
    emit('SIGNED_IN', 'B');
    await vi.advanceTimersByTimeAsync(0);
    const recovery = store.getState().auth;
    expect(recovery).toMatchObject({ isPasswordRecovery: true, status: 'authenticated', onboardingComplete: false });
    expect(selectFinancialSession(store.getState())).toBeNull();
    expect(resolveAuthRedirect(recovery.status, false, true, '(auth)', 'reset-password')).toBeNull();

    store.dispatch(setPasswordRecovery(false));
    expect(requireFinancialSession().userId).toBe('B');
    expect(resolveAuthRedirect(recovery.status, false, false, undefined, undefined)).toBe('/onboarding');
    store.dispatch(setOnboardingComplete({ displayName: 'Bea' }));
    const completed = store.getState().auth;
    expect(resolveAuthRedirect(completed.status, completed.onboardingComplete, false, 'onboarding', undefined)).toBe('/');
  });
});
