import { useQuery } from '@tanstack/react-query';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { getPublicConfig } from '@/services/config/env';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { readBudgetSnapshot } from '@/services/budget/budgetApiService';
import type { YearMonth } from '@/types/budget.types';

export function useDashboardBudgetQuery(month: string, enabled = true) {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useQuery({
    queryKey: financialQueryKey(session, useMocks, 'dashboard-budget', month),
    enabled: enabled && Boolean(session),
    queryFn: ({ signal }) => readBudgetSnapshot(month as YearMonth, session, signal),
  });
}