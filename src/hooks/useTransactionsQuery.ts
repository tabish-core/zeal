import { useQuery } from '@tanstack/react-query';

import { getPublicConfig } from '@/services/env';
import { getSupabaseClient } from '@/services/supabase';
import { fetchTransactions, type TransactionFilters } from '@/services/transactionsApi';

export function useTransactionsQuery(filters: TransactionFilters) {
  const { useMocks, apiBaseUrl } = getPublicConfig();

  return useQuery({
    queryKey: ['transactions', filters.month ?? 'all', filters.search ?? '', filters.bucket ?? 'all', filters.offset ?? 0],
    queryFn: async () => {
      if (useMocks || !apiBaseUrl) {
        return { items: [], total: 0, limit: filters.limit ?? 20, offset: filters.offset ?? 0 };
      }
      const supabase = getSupabaseClient();
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      return fetchTransactions(filters, data.session?.access_token ?? null);
    },
  });
}

