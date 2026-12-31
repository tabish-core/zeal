import { useQuery } from '@tanstack/react-query';

import { financialQueryKey } from '@/services/financialQueryKey';
import { runFinancialRequest } from '@/services/session';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/env';
import { fetchDebt } from '@/services/debtsApi';
import { getMockDebt } from '@/mocks/debts';

export function useDebtQuery(debtId: string) {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useQuery({
    queryKey: financialQueryKey(session, useMocks, 'debts', debtId),
    enabled: Boolean(session) && debtId.length > 0,
    queryFn: ({ signal }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? getMockDebt(debtId) : fetchDebt(debtId, token, 50, signal), signal),
  });
}
