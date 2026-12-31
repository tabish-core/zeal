import { useQuery } from '@tanstack/react-query';

import { getPublicConfig } from '@/services/env';
import { readTransactions, type TransactionFilters } from '@/services/transactionsApi';

export function useTransactionsQuery(filters: TransactionFilters) {
  const { useMocks, apiBaseUrl } = getPublicConfig();

  return useQuery({
    queryKey: ['transactions', filters.month ?? 'all', filters.search ?? '', filters.bucket ?? 'all', filters.limit ?? 20, filters.offset ?? 0],
    queryFn: () => readTransactions(filters, { useMocks, apiBaseUrl }),
  });
}
