import { useEffect } from 'react';
import { observeBudgetPersistence } from '@/services/budget/budgetPersistenceService';
import { getPublicConfig } from '@/services/config/env';

export function useBudgetHydration() {
  useEffect(() => observeBudgetPersistence(getPublicConfig().useMocks), []);
}