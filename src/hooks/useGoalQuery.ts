import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import { fetchGoal } from '@/services/goalsApi';
import { getMockGoal } from '@/mocks/goals';

export function useGoalQuery(goalId: string) {
  const { useMocks, apiBaseUrl } = getPublicConfig();
  return useQuery({
    queryKey: ['goals', goalId],
    queryFn: async () => {
      if (useMocks) return getMockGoal(goalId);
      if (!apiBaseUrl) throw new ApiError('API base URL is not configured.', 0);
      return fetchGoal(goalId, await getAccessToken());
    },
    enabled: goalId.length > 0,
  });
}
