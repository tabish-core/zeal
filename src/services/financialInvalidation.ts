import type { QueryClient } from '@tanstack/react-query';

import { financialQueryKey } from '@/services/financialQueryKey';
import { isFinancialSessionCurrent } from '@/services/session';
import type { AccountSession } from '@/store/authSlice';

export async function invalidateBudgetMonth(client: QueryClient, session: AccountSession | null, useMocks: boolean, month: string) {
  if (!isFinancialSessionCurrent(session)) return;
  await client.invalidateQueries({ queryKey: financialQueryKey(session, useMocks, 'dashboard-budget', month) });
}

export async function invalidateTransactionMonths(client: QueryClient, session: AccountSession | null, useMocks: boolean, months: readonly string[]) {
  if (!isFinancialSessionCurrent(session)) return;
  const affected = new Set(months);
  await Promise.all([
    ...Array.from(affected, (month) => invalidateBudgetMonth(client, session, useMocks, month)),
    ...['transactions', 'transactions-infinite'].map((domain) => client.invalidateQueries({
      queryKey: financialQueryKey(session, useMocks, domain),
      predicate: ({ queryKey }) => queryKey[5] === 'all' || affected.has(String(queryKey[5])),
    })),
  ]);
}
