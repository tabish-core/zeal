import { useQuery } from '@tanstack/react-query';

import { financialQueryKey } from '@/services/financialQueryKey';
import { runFinancialRequest } from '@/services/session';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/env';
import { fetchTransactions, type TransactionFilters } from '@/services/transactionsApi';

export function useTransactionsQuery(filters: TransactionFilters) {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useQuery({
    queryKey: financialQueryKey(session, useMocks, 'transactions', filters.month ?? 'all', filters.search ?? '', filters.bucket ?? 'all', filters.limit ?? 20, filters.offset ?? 0),
    enabled: Boolean(session),
    queryFn: ({ signal }) => runFinancialRequest(session, useMocks, (token) =>
      fetchTransactions(filters, token, signal), signal),
  });
}
