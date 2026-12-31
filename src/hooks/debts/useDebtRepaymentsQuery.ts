import { useInfiniteQuery } from '@tanstack/react-query';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/config/env';
import { fetchRepayments } from '@/services/debts/debtsService';
import { listMockRepayments } from '@/mocks/debts';

const PAGE_SIZE = 50;

export function useDebtRepaymentsQuery(debtId: string) {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useInfiniteQuery({
    queryKey: financialQueryKey(session, useMocks, 'debts', debtId, 'repayments', 50, PAGE_SIZE),
    initialPageParam: 50,
    enabled: false,
    queryFn: ({ pageParam, signal }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? listMockRepayments(debtId, pageParam, PAGE_SIZE) : fetchRepayments(debtId, pageParam, token, PAGE_SIZE, signal), signal),
    getNextPageParam: (page) => page.offset + page.items.length < page.total ? page.offset + page.limit : undefined,
  });
}