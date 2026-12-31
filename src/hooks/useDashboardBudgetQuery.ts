import { useQuery } from '@tanstack/react-query';

import { fetchBudgetSnapshot } from '@/services/budgetApi';
import { getAccessToken } from '@/services/session';
import type { YearMonth } from '@/types';

export function useDashboardBudgetQuery(month: string) {
  return useQuery({
    queryKey: ['dashboard-budget', month],
    queryFn: async () => {
      const token = await getAccessToken();
      return fetchBudgetSnapshot(month as YearMonth, token);
    },
  });
}
