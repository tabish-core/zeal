import { Platform } from 'react-native';

import { parsePersistedBudget } from '@/services/budgetSnapshotParser';
import type { BudgetDataSnapshot } from '@/store/budgetSlice';

export { parsePersistedBudget };

const STORAGE_KEY = 'zeal.budget.v1';

export function loadBudgetSnapshot(): {
  snapshot: BudgetDataSnapshot | null;
  error: string | null;
} {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) return { snapshot: null, error: null };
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

export function saveBudgetSnapshot(snapshot: BudgetDataSnapshot): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Storage write failures are non-fatal; Redux state remains authoritative for the session.
  }
}

