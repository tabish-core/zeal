import { ApiError } from '@/services/api/apiClient';
import { store } from '@/store';
import { clearAuth, selectFinancialSession, type AccountSession } from '@/store/authSlice';

export function isFinancialSessionCurrent(session: AccountSession | null): session is AccountSession {
  return session !== null && selectFinancialSession(store.getState()) === session;
}

export function assertFinancialSession(session: AccountSession | null): asserts session is AccountSession {
  if (!isFinancialSessionCurrent(session)) {
    throw new ApiError('Your session changed. Please try again.', 401);
  }
}

export async function getAccessToken(session: AccountSession | null, signal?: AbortSignal): Promise<string> {
  assertFinancialSession(session);
  const { getSupabaseClient } = await import('./supabaseService');
  assertFinancialSession(session);
  const { data, error } = (await getSupabaseClient()?.auth.getSession()) ?? {};
  assertFinancialSession(session);
  if (!error && data && (!data.session || data.session.user.id !== session.userId)) {
    // The SDK can observe missing or replaced storage before delivering an auth event.
    store.dispatch(clearAuth());
  }
  if (signal?.aborted) throw new ApiError('Request was canceled.', 0);
  if (error || data?.session?.user.id !== session.userId || !data.session.access_token) {
    throw new ApiError('Your session is unavailable. Please sign in again.', 401);
  }
  return data.session.access_token;
}

export async function runFinancialRequest<T>(
  session: AccountSession | null,
  useMocks: boolean,
  request: (token: string | null) => T | Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  assertFinancialSession(session);
  try {
    const token = useMocks ? null : await getAccessToken(session, signal);
    assertFinancialSession(session);
    if (signal?.aborted) throw new ApiError('Request was canceled.', 0);
    return await request(token);
  } finally {
    assertFinancialSession(session);
  }
}
