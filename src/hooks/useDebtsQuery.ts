import { useInfiniteQuery } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import { fetchDebts } from '@/services/debtsApi';
import { listMockDebts } from '@/mocks/debts';

const PAGE_SIZE = 50;

export function useDebtsQuery() {
  const { useMocks, apiBaseUrl } = getPublicConfig();
  return useInfiniteQuery({
    queryKey: ['debts'],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (useMocks) return listMockDebts(pageParam, PAGE_SIZE);
      if (!apiBaseUrl) throw new ApiError('API base URL is not configured.', 0);
      return fetchDebts(pageParam, await getAccessToken(), PAGE_SIZE);
    },
    getNextPageParam: (page) => page.offset + page.items.length < page.total ? page.offset + page.limit : undefined,
  });
}
