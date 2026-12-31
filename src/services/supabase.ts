import { createClient, navigatorLock, processLock, type Session, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getPublicConfig } from '@/services/env';
import { forgetRecoveryForRemovedSession, isNativeRecoveryStorage, persistRecoveryStatus, readRecoveryIdentity } from '@/services/nativePasswordRecovery';
import { fetchWithAuthWriteGuard } from '@/services/protectedAuthTransport';

function nativeSecureStorage(sessionKey: string): SupportedStorage {
  return {
    getItem: (key) => SecureStore.getItemAsync(key),
    setItem: (key, value) => SecureStore.setItemAsync(key, value),
    async removeItem(key) {
      const removedSession = key === sessionKey ? await SecureStore.getItemAsync(key).catch(() => null) : null;
      await SecureStore.deleteItemAsync(key);
      if (removedSession) await forgetRecoveryForRemovedSession(removedSession);
    },
  };
}

const webLocalStorage: SupportedStorage = {
  getItem: (key) => {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  },
  setItem: (key, value) => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  },
  removeItem: (key) => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  },
};

let client: SupabaseClient | null = null;
let initialized = false;

function authWriteLock() {
  if (Platform.OS !== 'web') return processLock;
  if (typeof navigator !== 'undefined' && navigator.locks) return navigatorLock;
  return undefined;
}

function authStorageKey(url: string): string {
  return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
}

export function runWithAuthSessionLock<T>(write: () => Promise<T>): Promise<T> {
  // The SDK's email sign-in and sign-up methods commit without acquiring its session lock.
  const lock = authWriteLock();
  const { supabaseUrl } = getPublicConfig();
  return lock && supabaseUrl ? lock(`lock:${authStorageKey(supabaseUrl)}`, -1, write) : write();
}

export function supportsProtectedAuthWrites(): boolean {
  return Boolean(authWriteLock());
}

export async function persistAuthRecoveryStatus(session: Session, status: 'pending' | 'completed'): Promise<boolean> {
  if (!isNativeRecoveryStorage()) return true;
  const { supabaseUrl } = getPublicConfig();
  const expected = readRecoveryIdentity(session);
  if (!supabaseUrl || !expected) return false;
  try {
    return await runWithAuthSessionLock(async () => {
      const raw = await SecureStore.getItemAsync(authStorageKey(supabaseUrl));
      const current = raw ? readRecoveryIdentity(JSON.parse(raw)) : null;
      if (current?.sessionId !== expected.sessionId || current.userId !== expected.userId) return false;
      return persistRecoveryStatus(session, status);
    });
  } catch {
    return false;
  }
}

export function getSupabaseClient(): SupabaseClient | null {
  if (initialized) return client;
  initialized = true;

  const { supabaseUrl, supabaseAnonKey } = getPublicConfig();
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const storageKey = authStorageKey(supabaseUrl);
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: Platform.OS === 'web' ? webLocalStorage : nativeSecureStorage(storageKey),
      // Match the SDK's existing key so stored sessions retain their location.
      storageKey,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      // Keep SDK session selection and its eventual storage commit under the same lock.
      lock: authWriteLock(),
      // The SDK can steal a timed-out browser lock while the previous writer is still active.
      lockAcquireTimeout: -1,
    },
    global: { fetch: fetchWithAuthWriteGuard },
  });

  return client;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseClient() !== null;
}

