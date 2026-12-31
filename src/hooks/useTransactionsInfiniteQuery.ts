import { useInfiniteQuery } from '@tanstack/react-query';

import { getPublicConfig } from '@/services/env';
import { readTransactions, type TransactionFilters } from '@/services/transactionsApi';

export function useTransactionsInfiniteQuery(filters: Omit<TransactionFilters, 'offset'>) {
  const { useMocks, apiBaseUrl } = getPublicConfig();

  return useInfiniteQuery({
    queryKey: ['transactions-infinite', filters.month ?? 'all', filters.search ?? '', filters.bucket ?? 'all', filters.limit ?? 20],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => readTransactions({ ...filters, offset: pageParam }, { useMocks, apiBaseUrl }),
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + lastPage.limit;
      return nextOffset < lastPage.total ? nextOffset : undefined;
    },
  });
}
