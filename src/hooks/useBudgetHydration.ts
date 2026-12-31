import { useEffect } from 'react';

import { loadBudgetSnapshot, saveBudgetSnapshot } from '@/services/budgetPersistence';
import { store } from '@/store';
import { hydrateBudget, setHydrationFailed } from '@/store/budgetSlice';

export function useBudgetHydration() {
  useEffect(() => {
    const { snapshot, error } = loadBudgetSnapshot();
    if (error) {
      store.dispatch(setHydrationFailed(error));
    } else {
      store.dispatch(hydrateBudget(snapshot));
    }

    const unsubscribe = store.subscribe(() => {
      const state = store.getState().budget;
      if (!state.hydrated) return;
      saveBudgetSnapshot({
        version: 1,
        incomeEntries: state.incomeEntries,
        percentages: state.percentages,
        subPots: state.subPots,
      });
    });

    return unsubscribe;
  }, []);
}
