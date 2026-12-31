import { useInfiniteQuery } from '@tanstack/react-query';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/config/env';
import { fetchTransactions, type TransactionFilters } from '@/services/transactions/transactionsService';

export function useTransactionsInfiniteQuery(filters: Omit<TransactionFilters, 'offset'>) {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useInfiniteQuery({
    queryKey: financialQueryKey(session, useMocks, 'transactions-infinite', filters.month ?? 'all', filters.search ?? '', filters.bucket ?? 'all', filters.limit ?? 20),
    initialPageParam: 0,
    enabled: Boolean(session),
    queryFn: ({ pageParam, signal }) => runFinancialRequest(session, useMocks, (token) =>
      fetchTransactions({ ...filters, offset: pageParam }, token, signal), signal),
    getNextPageParam: (lastPage) => {
      if (lastPage.items.length === 0) return undefined;
      const nextOffset = lastPage.offset + lastPage.items.length;
      return nextOffset < lastPage.total ? nextOffset : undefined;
    },
  });
}