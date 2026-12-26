import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import { fetchTransactions, type TransactionFilters } from '@/services/transactionsApi';

export function useTransactionsQuery(filters: TransactionFilters) {
  const { useMocks, apiBaseUrl } = getPublicConfig();

  return useQuery({
    queryKey: ['transactions', filters.month ?? 'all', filters.search ?? '', filters.bucket ?? 'all', filters.limit ?? 20, filters.offset ?? 0],
    queryFn: async () => {
      if (useMocks) {
        return { items: [], total: 0, limit: filters.limit ?? 20, offset: filters.offset ?? 0 };
      }
      if (!apiBaseUrl) {
        throw new ApiError('API base URL is not configured.', 0);
      }
      const accessToken = await getAccessToken();
      return fetchTransactions(filters, accessToken);
    },
  });
}

export function useTransactionsInfiniteQuery(filters: Omit<TransactionFilters, 'offset'>) {
  const { useMocks, apiBaseUrl } = getPublicConfig();

  return useInfiniteQuery({
    queryKey: ['transactions-infinite', filters.month ?? 'all', filters.search ?? '', filters.bucket ?? 'all', filters.limit ?? 20],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (useMocks) {
        return { items: [], total: 0, limit: filters.limit ?? 20, offset: pageParam };
      }
      if (!apiBaseUrl) {
        throw new ApiError('API base URL is not configured.', 0);
      }
      const accessToken = await getAccessToken();
      return fetchTransactions({ ...filters, offset: pageParam }, accessToken);
    },
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + lastPage.limit;
      return nextOffset < lastPage.total ? nextOffset : undefined;
    },
  });
}