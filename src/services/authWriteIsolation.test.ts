import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js';
import { QueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { subscribeToAuth } from '@/services/authBootstrap';
import { signInWithEmail, signOut, updatePassword } from '@/services/authService';
import { getSupabaseClient } from '@/services/supabase';
import { store } from '@/store';
import { beginSession, clearAuth, selectFinancialSession, setAuthenticated } from '@/store/authSlice';

vi.mock('expo-linking', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => {
    if (key === unreadableKey) throw new Error('SecureStore read failed');
    return storage.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    if (key === unwritableKey) throw new Error('SecureStore write failed');
    storage.set(key, value);
  },
  deleteItemAsync: async (key: string) => { storage.delete(key); },
}));
vi.mock('@/services/env', () => ({
  getPublicConfig: () => ({ supabaseUrl: 'https://auth.example.invalid', supabaseAnonKey: 'public-test-key' }),
}));

const storageKey = 'sb-auth-auth-token';
const storage = new Map<string, string>();
let client: SupabaseClient;
let stopAuth: (() => void) | undefined;
let unreadableKey: string | undefined;
let unwritableKey: string | undefined;

function sdkSession(id: 'A' | 'B', method = 'password', suffix = id === 'A' ? '1' : '2'): Session {
  const payload = { sub: id, session_id: `00000000-0000-4000-8000-00000000000${suffix}`, amr: [{ method }] };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return {
    access_token: `header.${encoded}.signature`,
    refresh_token: `refresh-${id}`,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    expires_in: 3600,
    token_type: 'bearer',
    user: { id, app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '' },
  };
}

function activate(id: 'A' | 'B', recovery: boolean) {
  storage.set(storageKey, JSON.stringify(sdkSession(id, recovery ? 'otp' : 'password')));
  store.dispatch(beginSession({ userId: id, recovery }));
  store.dispatch(setAuthenticated({ userId: id, email: null, displayName: id, onboardingComplete: true }));
  const session = store.getState().auth.session;
  if (!session) throw new Error('Expected an account session.');
  return session;
}

function mountRecovery(session: Session) {
  storage.set(storageKey, JSON.stringify(session));
  stopAuth = subscribeToAuth({
    onAuthStateChange(callback) {
      void callback('PASSWORD_RECOVERY', session);
      return { data: { subscription: { id: 'recovery', callback, unsubscribe: () => {} } } };
    },
  }, new QueryClient());
}

function restartAuth() {
  stopAuth?.();
  store.dispatch(clearAuth());
  stopAuth = subscribeToAuth(client.auth, new QueryClient());
}

async function expectRecoveryGate(userId = 'A') {
  await vi.waitFor(() => expect(store.getState().auth).toMatchObject({ status: 'authenticated', userId, isPasswordRecovery: true }));
  expect(selectFinancialSession(store.getState())).toBeNull();
}

const recoveryKey = 'zeal.auth.recovery.v1.00000000-0000-4000-8000-000000000001';

function mockProfileAndReset(resetResponse = () => Response.json(sdkSession('A').user)) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/auth/v1/user') && init?.method === 'PUT') return resetResponse();
    return Response.json({ id: 'A', display_name: 'Alex', currency: 'GBP' });
  });
}

const operations = [
  { name: 'password change', recovery: true, run: () => updatePassword(accountA(), 'test-password') },
  { name: 'sign-out', recovery: false, run: () => signOut(accountA()) },
] as const;

function accountA() {
  const session = store.getState().auth.session;
  if (session?.userId !== 'A') throw new Error('Expected account A.');
  return session;
}

describe('Supabase auth write isolation', () => {
  beforeEach(() => {
    storage.clear();
    unreadableKey = undefined;
    unwritableKey = undefined;
    store.dispatch(clearAuth());
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Expected a configured client.');
    client = supabase;
  });

  afterEach(() => {
    stopAuth?.();
    stopAuth = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => client.auth.dispose());

  it.each(operations)('rejects $name when the SDK selects another account before dispatch', async ({ recovery, run }) => {
    activate('A', recovery);
    const preflight = await client.auth.getSession();
    vi.spyOn(client.auth, 'getSession').mockImplementationOnce(async () => {
      storage.set(storageKey, JSON.stringify(sdkSession('B')));
      return preflight;
    });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    expect((await run()).error).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
    expect((await client.auth.getSession()).data.session?.user.id).toBe('B');
  });

  it.each(operations)('does not commit a late $name after another account becomes active', async ({ recovery, run }) => {
    activate('A', recovery);
    const observed = Promise.withResolvers<string | null>();
    const response = Promise.withResolvers<Response>();
    vi.stubGlobal('fetch', vi.fn((_url: string, { headers }: RequestInit) => {
      observed.resolve(new Headers(headers).get('Authorization'));
      return response.promise;
    }));
    const pending = run();
    expect(await observed.promise).toBe(`Bearer ${sdkSession('A', recovery ? 'otp' : 'password').access_token}`);

    activate('B', false);
    response.resolve(recovery ? Response.json(sdkSession('A').user) : new Response(null, { status: 204 }));

    expect((await pending).error).toBeTruthy();
    expect((await client.auth.getSession()).data.session?.user.id).toBe('B');
  });

  it('uses the active recovery account for password changes and preserves SDK sign-out', async () => {
    const a = activate('A', true);
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json(sdkSession('A').user))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);

    expect((await updatePassword(a, 'test-password')).error).toBeNull();
    expect(fetch.mock.calls[0][0]).toBe('https://auth.example.invalid/auth/v1/user');
    expect((await client.auth.getSession()).data.session?.user.id).toBe('A');
    expect((await signOut(a)).error).toBeNull();
    expect(fetch.mock.calls[1][0]).toBe('https://auth.example.invalid/auth/v1/logout?scope=global');
    expect((await client.auth.getSession()).data.session).toBeNull();
    expect(storage.has(recoveryKey)).toBe(false);
  });

  it('lets an in-flight sign-out finish before a concurrent sign-in can commit another account', async () => {
    const a = activate('A', false);
    const observed = Promise.withResolvers<void>();
    const response = Promise.withResolvers<Response>();
    const fetch = vi.fn()
      .mockImplementationOnce(() => {
        observed.resolve();
        return response.promise;
      })
      .mockResolvedValueOnce(Response.json(sdkSession('B')));
    vi.stubGlobal('fetch', fetch);

    const pendingSignOut = signOut(a);
    await observed.promise;
    const pendingSignIn = signInWithEmail('b@example.invalid', 'test-password');
    await Promise.resolve();
    expect(fetch).toHaveBeenCalledTimes(1);
    response.resolve(new Response(null, { status: 204 }));

    expect((await pendingSignOut).error).toBeNull();
    expect((await pendingSignIn).error).toBeNull();
    expect((await client.auth.getSession()).data.session?.user.id).toBe('B');
  });

  it('restores the native recovery gate before financial auth after a restart and token rotation', async () => {
    vi.stubGlobal('fetch', mockProfileAndReset());
    mountRecovery(sdkSession('A', 'otp'));
    await expectRecoveryGate();
    expect(JSON.parse(storage.get(recoveryKey) ?? 'null')).toEqual({ userId: 'A', status: 'pending' });

    const rotated = sdkSession('A', 'otp');
    rotated.access_token += 'rotated';
    storage.set(storageKey, JSON.stringify(rotated));
    restartAuth();
    expect(selectFinancialSession(store.getState())).toBeNull();
    await expectRecoveryGate();
  });

  it('does not apply a pending marker to another account or another session for the same account', async () => {
    vi.stubGlobal('fetch', mockProfileAndReset());
    mountRecovery(sdkSession('A', 'otp'));
    await expectRecoveryGate();

    for (const session of [sdkSession('B'), sdkSession('A', 'password', '3')]) {
      storage.set(storageKey, JSON.stringify(session));
      restartAuth();
      await vi.waitFor(() => expect(selectFinancialSession(store.getState())?.userId).toBe(session.user.id));
      expect(JSON.parse(storage.get(recoveryKey) ?? 'null')).toMatchObject({ status: 'pending' });
    }
  });

  it('keeps financial auth unavailable during the storage read and ignores an obsolete recovery result', async () => {
    vi.stubGlobal('fetch', mockProfileAndReset());
    const reading = Promise.withResolvers<void>();
    const oldMarker = Promise.withResolvers<string>();
    const read = SecureStore.getItemAsync;
    vi.spyOn(SecureStore, 'getItemAsync').mockImplementation((key) => {
      if (key !== recoveryKey) return read(key);
      reading.resolve();
      return oldMarker.promise;
    });
    let emit: (event: AuthChangeEvent, session: Session) => void = () => {};
    stopAuth = subscribeToAuth({
      onAuthStateChange(callback) {
        emit = (event, session) => { void callback(event, session); };
        return { data: { subscription: { id: 'test', callback, unsubscribe: () => {} } } };
      },
    }, new QueryClient());

    emit('INITIAL_SESSION', sdkSession('A', 'otp'));
    await reading.promise;
    expect(store.getState().auth.status).toBe('loading');
    expect(selectFinancialSession(store.getState())).toBeNull();

    emit('SIGNED_IN', sdkSession('B'));
    await vi.waitFor(() => expect(selectFinancialSession(store.getState())?.userId).toBe('B'));
    oldMarker.resolve(JSON.stringify({ userId: 'A', status: 'pending' }));
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(selectFinancialSession(store.getState())?.userId).toBe('B');
  });

  it('restores normal financial auth only after the successful reset is saved', async () => {
    vi.stubGlobal('fetch', mockProfileAndReset());
    mountRecovery(sdkSession('A', 'otp'));
    await expectRecoveryGate();
    expect((await updatePassword(accountA(), 'test-password')).error).toBeNull();
    expect(JSON.parse(storage.get(recoveryKey) ?? 'null')).toMatchObject({ status: 'completed' });
    restartAuth();
    await vi.waitFor(() => expect(selectFinancialSession(store.getState())?.userId).toBe('A'));
    expect(store.getState().auth.onboardingComplete).toBe(true);
  });

  it('retains the native gate across restart after a failed password reset', async () => {
    vi.stubGlobal('fetch', mockProfileAndReset(() => Response.json({ message: 'Reset rejected' }, { status: 400 })));
    mountRecovery(sdkSession('A', 'otp'));
    await expectRecoveryGate();
    expect((await updatePassword(accountA(), 'test-password')).error).toBeTruthy();
    expect(JSON.parse(storage.get(recoveryKey) ?? 'null')).toMatchObject({ status: 'pending' });
    restartAuth();
    await expectRecoveryGate();
  });

  it.each(['missing', 'invalid', 'wrong account', 'unreadable'] as const)(
    'does not authorize an ambiguous restored session with a %s marker',
    async (failure) => {
      const fetch = mockProfileAndReset();
      vi.stubGlobal('fetch', fetch);
      storage.set(storageKey, JSON.stringify(sdkSession('A', 'otp')));
      if (failure === 'invalid') storage.set(recoveryKey, '{');
      if (failure === 'wrong account') storage.set(recoveryKey, JSON.stringify({ userId: 'B', status: 'completed' }));
      if (failure === 'unreadable') {
        storage.set(recoveryKey, JSON.stringify({ userId: 'A', status: 'pending' }));
        unreadableKey = recoveryKey;
      }
      restartAuth();
      await vi.waitFor(() => expect(store.getState().auth).toMatchObject({ status: 'unauthenticated', session: null }));
      expect(selectFinancialSession(store.getState())).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('fails closed on restart when SecureStore rejected the pending recovery write', async () => {
    vi.stubGlobal('fetch', mockProfileAndReset());
    unwritableKey = recoveryKey;
    mountRecovery(sdkSession('A', 'otp'));
    await expectRecoveryGate();
    expect(storage.has(recoveryKey)).toBe(false);
    restartAuth();
    await vi.waitFor(() => expect(store.getState().auth.session).toBeNull());
    expect(selectFinancialSession(store.getState())).toBeNull();
  });

  it('keeps the gate when the server reset succeeds but SecureStore rejects completion', async () => {
    vi.stubGlobal('fetch', mockProfileAndReset());
    mountRecovery(sdkSession('A', 'otp'));
    await expectRecoveryGate();
    unwritableKey = recoveryKey;
    expect((await updatePassword(accountA(), 'test-password')).error).toContain('could not save recovery completion');
    expect(JSON.parse(storage.get(recoveryKey) ?? 'null')).toMatchObject({ status: 'pending' });
    restartAuth();
    await expectRecoveryGate();
  });
});
