import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import { fetchDebt } from '@/services/debtsApi';
import { getMockDebt } from '@/mocks/debts';

export function useDebtQuery(debtId: string) {
  const { useMocks, apiBaseUrl } = getPublicConfig();
  return useQuery({
    queryKey: ['debts', debtId],
    queryFn: async () => {
      if (useMocks) return getMockDebt(debtId);
      if (!apiBaseUrl) throw new ApiError('API base URL is not configured.', 0);
      return fetchDebt(debtId, await getAccessToken());
    },
    enabled: debtId.length > 0,
  });
}
