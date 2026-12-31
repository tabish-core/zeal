import { useQuery } from '@tanstack/react-query';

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
