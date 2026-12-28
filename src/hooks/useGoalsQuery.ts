import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import { fetchGoals } from '@/services/goalsApi';
import { listMockGoals } from '@/mocks/goals';

export function useGoalsQuery() {
  const { useMocks, apiBaseUrl } = getPublicConfig();
  return useQuery({
    queryKey: ['goals'],
    queryFn: async () => {
      if (useMocks) return listMockGoals();
      if (!apiBaseUrl) throw new ApiError('API base URL is not configured.', 0);
      return fetchGoals(await getAccessToken());
    },
  });
}
