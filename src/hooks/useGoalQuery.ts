import { useQuery } from '@tanstack/react-query';

import { financialQueryKey } from '@/services/financialQueryKey';
import { runFinancialRequest } from '@/services/session';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/env';
import { fetchGoal } from '@/services/goalsApi';
import { getMockGoal } from '@/mocks/goals';

export function useGoalQuery(goalId: string) {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useQuery({
    queryKey: financialQueryKey(session, useMocks, 'goals', goalId),
    enabled: Boolean(session) && goalId.length > 0,
    queryFn: ({ signal }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? getMockGoal(goalId) : fetchGoal(goalId, token, signal), signal),
  });
}
