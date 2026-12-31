import { useQuery } from '@tanstack/react-query';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/config/env';
import { fetchTransactions, type TransactionFilters } from '@/services/transactions/transactionsService';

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