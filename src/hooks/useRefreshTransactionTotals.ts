import { useQueryClient } from '@tanstack/react-query';

import { financialQueryKey } from '@/services/financialQueryKey';
import { assertFinancialSession } from '@/services/session';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

export function useRefreshTransactionTotals() {
  const queryClient = useQueryClient();
  const session = useAppSelector(selectFinancialSession);

  return async () => {
    assertFinancialSession(session);
    await Promise.all(['dashboard-budget', 'transactions', 'transactions-infinite'].map((key) =>
      queryClient.invalidateQueries({ queryKey: financialQueryKey(session, false, key) }),
    ));
    assertFinancialSession(session);
  };
}
