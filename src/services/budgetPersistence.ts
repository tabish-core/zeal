import { Platform } from 'react-native';

import { parsePersistedBudget } from '@/services/budgetSnapshotParser';
import { isFinancialSessionCurrent } from '@/services/session';
import { store } from '@/store';
import { selectFinancialSession, type AccountSession } from '@/store/authSlice';
import { hydrateBudget, setHydrationFailed, type BudgetDataSnapshot, type BudgetState } from '@/store/budgetSlice';

export { parsePersistedBudget };

const blockedSnapshots = new Set<string>();

function storageKey(userId: string, useMocks: boolean) {
  // The legacy zeal.budget.v1 snapshot has no owner and is excluded from hydration.
  return `zeal.budget.v1.${useMocks ? 'mock' : 'api'}.${encodeURIComponent(userId)}`;
}

function budgetStorage() {
  return Platform.OS === 'web' && typeof window !== 'undefined' ? window.localStorage : undefined;
}

export function invalidateBudgetSnapshots(userId: string): void {
  for (const useMocks of [false, true]) {
    const key = storageKey(userId, useMocks);
    try {
      budgetStorage()?.removeItem(key);
    } catch {
      try {
        // A failed deletion can still be invalidated if storage allows overwriting.
        budgetStorage()?.setItem(key, 'null');
      } catch {
        blockedSnapshots.add(key);
        continue;
      }
    }
    blockedSnapshots.delete(key);
  }
}

export function loadBudgetSnapshot(session: AccountSession, useMocks: boolean): {
  snapshot: BudgetDataSnapshot | null;
  error: string | null;
} {
  if (!isFinancialSessionCurrent(session)) return { snapshot: null, error: null };
  try {
    const key = storageKey(session.userId, useMocks);
    if (blockedSnapshots.has(key)) return { snapshot: null, error: null };
    const storage = budgetStorage();
    if (storage) {
      const raw = storage.getItem(key);
      if (raw === null || raw === 'null') return { snapshot: null, error: null };
      const parsed = parsePersistedBudget(raw);
      if (!parsed) {
        return {
          snapshot: null,
          error: 'Saved budget data was corrupted or outdated and could not be loaded.',
        };
      }
      return { snapshot: parsed, error: null };
    }
    // Native persistence requires an approved storage package (not yet installed).
    return { snapshot: null, error: null };
  } catch {
    return {
      snapshot: null,
      error: 'Saved budget data could not be accessed.',
    };
  }
}

export function saveBudgetSnapshot(session: AccountSession, useMocks: boolean, snapshot: BudgetDataSnapshot): void {
  if (!isFinancialSessionCurrent(session)) return;
  try {
    const storage = budgetStorage();
    if (!storage) return;
    const key = storageKey(session.userId, useMocks);
    storage.setItem(key, JSON.stringify(snapshot));
    blockedSnapshots.delete(key);
  } catch {
    // Storage write failures are non-fatal; Redux state remains authoritative for the session.
  }
}

export function observeBudgetPersistence(useMocks: boolean) {
  let previousSession: AccountSession | null = null;
  let previousBudget: BudgetState | undefined;

  const sync = () => {
    const state = store.getState();
    const session = selectFinancialSession(state);
    const budget = state.budget;
    if (session !== previousSession) {
      previousSession = session;
      previousBudget = budget;
      if (!session) return;
      const { snapshot, error } = loadBudgetSnapshot(session, useMocks);
      store.dispatch(error ? setHydrationFailed(error) : hydrateBudget(snapshot));
      return;
    }
    if (session && budget.hydrated && budget !== previousBudget && !budget.recoveryError) {
      previousBudget = budget;
      saveBudgetSnapshot(session, useMocks, {
        version: 1,
        incomeEntries: budget.incomeEntries,
        percentages: budget.percentages,
        subPots: budget.subPots,
      });
    }
  };

  const unsubscribe = store.subscribe(sync);
  sync();
  return unsubscribe;
}

