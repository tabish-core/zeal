import { useQuery } from '@tanstack/react-query';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/config/env';
import { fetchGoals } from '@/services/goals/goalsService';
import { listMockGoals } from '@/mocks/goals';

export function useGoalsQuery() {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useQuery({
    queryKey: financialQueryKey(session, useMocks, 'goals'),
    enabled: Boolean(session),
    queryFn: ({ signal }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? listMockGoals() : fetchGoals(token, signal), signal),
  });
}