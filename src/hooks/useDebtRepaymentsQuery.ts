import { useInfiniteQuery } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import { fetchRepayments } from '@/services/debtsApi';
import { listMockRepayments } from '@/mocks/debts';

const PAGE_SIZE = 50;

export function useDebtRepaymentsQuery(debtId: string) {
  const { useMocks, apiBaseUrl } = getPublicConfig();
  return useInfiniteQuery({
    queryKey: ['debts', debtId, 'repayments'],
    initialPageParam: 50,
    enabled: false,
    queryFn: async ({ pageParam }) => {
      if (useMocks) return listMockRepayments(debtId, pageParam, PAGE_SIZE);
      if (!apiBaseUrl) throw new ApiError('API base URL is not configured.', 0);
      return fetchRepayments(debtId, pageParam, await getAccessToken(), PAGE_SIZE);
    },
    getNextPageParam: (page) => page.offset + page.items.length < page.total ? page.offset + page.limit : undefined,
  });
}
