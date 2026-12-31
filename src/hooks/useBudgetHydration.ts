import { useEffect } from 'react';

import { observeBudgetPersistence } from '@/services/budgetPersistence';
import { getPublicConfig } from '@/services/env';

export function useBudgetHydration() {
  useEffect(() => observeBudgetPersistence(getPublicConfig().useMocks), []);
}
