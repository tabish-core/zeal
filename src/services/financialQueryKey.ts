import type { AccountSession } from '@/store/authSlice';

export function financialQueryKey(
  session: AccountSession | null,
  useMocks: boolean,
  ...parts: readonly (string | number)[]
) {
  return ['financial', session?.userId ?? null, session?.generation ?? null, useMocks ? 'mock' : 'api', ...parts] as const;
}
