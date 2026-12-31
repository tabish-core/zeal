import { useInfiniteQuery } from '@tanstack/react-query';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { getPublicConfig } from '@/services/config/env';
import { fetchDebts } from '@/services/debts/debtsService';
import { listMockDebts } from '@/mocks/debts';

const PAGE_SIZE = 50;

export function useDebtsQuery() {
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  return useInfiniteQuery({
    queryKey: financialQueryKey(session, useMocks, 'debts', PAGE_SIZE),
    initialPageParam: 0,
    enabled: Boolean(session),
    queryFn: ({ pageParam, signal }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? listMockDebts(pageParam, PAGE_SIZE) : fetchDebts(pageParam, token, PAGE_SIZE, signal), signal),
    getNextPageParam: (page) => page.offset + page.items.length < page.total ? page.offset + page.limit : undefined,
  });
}