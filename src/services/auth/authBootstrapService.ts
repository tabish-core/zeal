import type { SupabaseClient } from '@supabase/supabase-js';
import type { QueryClient } from '@tanstack/react-query';
import { resetMockDebts } from '@/mocks/debts';
import { resetMockGoals } from '@/mocks/goals';
import { invalidateBudgetSnapshots } from '@/services/budget/budgetPersistenceService';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { store } from '@/store';
import { beginSession, clearAuth, setAuthenticated, setPasswordRecovery, setSessionEmail, suspendSession, type AccountSession } from '@/store/authSlice';
import { fetchUserProfile } from './authService';
import { isNativeRecoveryStorage, readRecoveryIdentity, restoreRecoveryStatus } from './nativePasswordRecoveryService';
import { persistAuthRecoveryStatus } from './supabaseService';

export function subscribeToAuth(auth: Pick<SupabaseClient['auth'], 'onAuthStateChange'>, client: QueryClient) {
  let active = true;
  let profileTimer: ReturnType<typeof setTimeout> | undefined;
  let nativeSessionId: string | undefined;
  const verifyRecovery = isNativeRecoveryStorage();

  function discardPreviousSession(previous: AccountSession) {
    for (const useMocks of [false, true]) {
      const queryKey = financialQueryKey(previous, useMocks);
      void client.cancelQueries({ queryKey });
      client.removeQueries({ queryKey });
      const mutationCache = client.getMutationCache();
      for (const mutation of mutationCache.findAll({ mutationKey: queryKey })) {
        mutationCache.remove(mutation);
      }
    }
    resetMockDebts();
    resetMockGoals();
  }

  let observedSession = store.getState().auth.session;
  const stopSessionCleanup = store.subscribe(() => {
    const session = store.getState().auth.session;
    if (session === observedSession) return;
    const previous = observedSession;
    observedSession = session;
    if (!previous) return;
    discardPreviousSession(previous);
    if (previous.userId !== session?.userId) invalidateBudgetSnapshots(previous.userId);
  });

  const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
    if (!active) return;
    const previous = store.getState().auth;
    const user = session?.user;
    if (event === 'SIGNED_OUT' || !session || !user?.id) {
      nativeSessionId = undefined;
      clearTimeout(profileTimer);
      profileTimer = undefined;
      if (previous.status !== 'unauthenticated') store.dispatch(clearAuth());
      return;
    }

    const recovery = event === 'PASSWORD_RECOVERY';
    const receivedId = verifyRecovery ? readRecoveryIdentity(session)?.sessionId : undefined;
    const replaced = verifyRecovery && previous.session !== null && nativeSessionId !== receivedId;
    nativeSessionId = receivedId;
    const changed = replaced || previous.session?.userId !== user.id || (recovery && !previous.isPasswordRecovery);
    if (changed) {
      clearTimeout(profileTimer);
      store.dispatch(beginSession({ userId: user.id, recovery, verifyRecovery }));
    }
    store.dispatch(setSessionEmail(user.email ?? null));
    const current = store.getState().auth;
    if (current.status === 'authenticated' || (!changed && profileTimer !== undefined)) return;

    // Leave Supabase's synchronous auth notification before starting a profile request.
    profileTimer = setTimeout(async () => {
      const isCurrent = () => active && store.getState().auth.session === current.session;
      if (!isCurrent()) return;
      if (verifyRecovery) {
        if (recovery) {
          await persistAuthRecoveryStatus(session, 'pending');
        } else {
          const restored = await restoreRecoveryStatus(session);
          if (!isCurrent()) return;
          if (restored === 'unavailable') {
            profileTimer = undefined;
            store.dispatch(clearAuth());
            return;
          }
          store.dispatch(setPasswordRecovery(restored === 'recovery'));
        }
      }
      if (!isCurrent()) return;
      if (verifyRecovery && recovery && !replaced && previous.userId === user.id && previous.status === 'authenticated') {
        store.dispatch(setAuthenticated({
          userId: user.id,
          email: store.getState().auth.email,
          displayName: previous.displayName,
          onboardingComplete: previous.onboardingComplete,
        }));
        return;
      }
      const profile = await fetchUserProfile(user.id).catch(() => null);
      if (!isCurrent()) return;
      const displayName = profile?.id === user.id ? profile.displayName : null;
      store.dispatch(setAuthenticated({
        userId: user.id,
        email: store.getState().auth.email,
        displayName,
        onboardingComplete: Boolean(displayName?.trim()),
      }));
    }, 0);
  });

  return () => {
    if (!active) return;
    active = false;
    clearTimeout(profileTimer);
    subscription.unsubscribe();
    store.dispatch(suspendSession());
    stopSessionCleanup();
  };
}