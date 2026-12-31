import * as Linking from 'expo-linking';
import type { AuthError, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { runProtectedAuthWrite } from '@/services/protectedAuthTransport';
import { getSupabaseClient, persistAuthRecoveryStatus, runWithAuthSessionLock, supportsProtectedAuthWrites } from '@/services/supabase';
import { store } from '@/store';
import type { AccountSession } from '@/store/authSlice';

export interface AuthResult<T = void> {
  readonly data: T | null;
  readonly error: string | null;
  readonly code?: 'NOT_CONFIGURED' | 'UNVERIFIED' | 'INVALID_CREDENTIALS' | 'NETWORK' | 'UNKNOWN';
}

export interface UserProfile {
  readonly id: string;
  readonly displayName: string | null;
  readonly currency: 'GBP';
}

const NOT_CONFIGURED_MSG =
  'Authentication is not configured in this build. You can still use the Budget Split Calculator without an account.';

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validatePassword(password: string, requireStrength = false): string | null {
  if (!password) return 'Enter your password.';
  if (requireStrength && password.length < 8) {
    return 'Use at least 8 characters.';
  }
  return null;
}

function getRedirectUrl(path: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${path}`;
  }
  return Linking.createURL(path);
}

function mapAuthError(rawMessage: string): {
  message: string;
  code: AuthResult['code'];
} {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('email not confirmed')) {
    return {
      message: 'Verify your email address before signing in.',
      code: 'UNVERIFIED',
    };
  }
  if (lower.includes('invalid login credentials')) {
    return {
      message: 'Incorrect email or password. Please try again.',
      code: 'INVALID_CREDENTIALS',
    };
  }
  if (lower.includes('expired') || lower.includes('invalid token')) {
    return {
      message: 'This link is invalid or has expired. Request a new email to continue.',
      code: 'UNKNOWN',
    };
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return {
      message: 'Network error. Check your connection and try again.',
      code: 'NETWORK',
    };
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return {
      message: 'Too many attempts. Please wait a moment and try again.',
      code: 'UNKNOWN',
    };
  }
  return {
    message: 'Unable to complete this request right now. Please try again.',
    code: 'UNKNOWN',
  };
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: NOT_CONFIGURED_MSG, code: 'NOT_CONFIGURED' };
  }
  try {
    const { error } = await runWithAuthSessionLock(() => supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: getRedirectUrl('/(auth)/sign-in'),
      },
    }));
    if (error) {
      const mapped = mapAuthError(error.message);
      return { data: null, error: mapped.message, code: mapped.code };
    }
    return { data: null, error: null };
  } catch {
    return {
      data: null,
      error: 'Network error. Check your connection and try again.',
      code: 'NETWORK',
    };
  }
}

export async function resendVerificationEmail(email: string): Promise<AuthResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: NOT_CONFIGURED_MSG, code: 'NOT_CONFIGURED' };
  }
  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: getRedirectUrl('/(auth)/sign-in'),
      },
    });
    if (error) {
      const mapped = mapAuthError(error.message);
      return { data: null, error: mapped.message, code: mapped.code };
    }
    return { data: null, error: null };
  } catch {
    return {
      data: null,
      error: 'Network error. Check your connection and try again.',
      code: 'NETWORK',
    };
  }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: NOT_CONFIGURED_MSG, code: 'NOT_CONFIGURED' };
  }
  try {
    const { error } = await runWithAuthSessionLock(() => supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    }));
    if (error) {
      const mapped = mapAuthError(error.message);
      return { data: null, error: mapped.message, code: mapped.code };
    }
    return { data: null, error: null };
  } catch {
    return {
      data: null,
      error: 'Network error. Check your connection and try again.',
      code: 'NETWORK',
    };
  }
}

export async function sendPasswordResetEmail(email: string): Promise<AuthResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: NOT_CONFIGURED_MSG, code: 'NOT_CONFIGURED' };
  }
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getRedirectUrl('/(auth)/reset-password'),
    });
    if (error) {
      const mapped = mapAuthError(error.message);
      // Do not reveal whether an arbitrary email exists.
      if (mapped.code === 'NETWORK' || mapped.code === 'NOT_CONFIGURED') {
        return { data: null, error: mapped.message, code: mapped.code };
      }
    }
    return { data: null, error: null };
  } catch {
    return {
      data: null,
      error: 'Network error. Check your connection and try again.',
      code: 'NETWORK',
    };
  }
}

async function writeAuthSession(
  operation: 'password' | 'signOut',
  session: AccountSession,
  write: (auth: SupabaseClient['auth']) => Promise<{ error: AuthError | null }>,
): Promise<AuthResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: NOT_CONFIGURED_MSG, code: 'NOT_CONFIGURED' };
  }
  if (!supportsProtectedAuthWrites()) {
    return { data: null, error: 'Open ZEAL in a browser that supports secure session changes.', code: 'UNKNOWN' };
  }
  const isCurrent = () => {
    const auth = store.getState().auth;
    return auth.session === session && auth.status === 'authenticated'
      && (operation !== 'password' || auth.isPasswordRecovery);
  };
  const changed: AuthResult = { data: null, error: 'Your session changed. Please try again.', code: 'UNKNOWN' };
  try {
    if (!isCurrent()) return changed;
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (!isCurrent() || sessionError || data.session?.user.id !== session.userId || !data.session.access_token) return changed;
    const { error } = await runProtectedAuthWrite(
      { operation, accessToken: data.session.access_token, isCurrent },
      () => write(supabase.auth),
    );
    if (error) {
      const mapped = mapAuthError(error.message);
      return { data: null, error: mapped.message, code: mapped.code };
    }
    if (operation === 'password') {
      if (!isCurrent()) return changed;
      const persisted = await persistAuthRecoveryStatus(data.session, 'completed');
      if (!isCurrent()) return changed;
      if (!persisted) {
        return { data: null, error: 'Your password was updated, but ZEAL could not save recovery completion. Try again.', code: 'UNKNOWN' };
      }
    }
    return { data: null, error: null };
  } catch {
    return {
      data: null,
      error: operation === 'password' ? 'Unable to update your password right now. Please try again.'
        : 'Unable to sign out right now. Please try again.',
      code: 'NETWORK',
    };
  }
}

export function updatePassword(session: AccountSession, newPassword: string): Promise<AuthResult> {
  return writeAuthSession('password', session, (auth) => auth.updateUser({ password: newPassword }));
}

export function signOut(session: AccountSession): Promise<AuthResult> {
  return writeAuthSession('signOut', session, (auth) => auth.signOut());
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, currency')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) return null;
    return {
      id: data.id,
      displayName: typeof data.display_name === 'string' ? data.display_name : null,
      currency: 'GBP',
    };
  } catch {
    return null;
  }
}

export async function completeOnboardingProfile(
  userId: string,
  displayName: string,
): Promise<AuthResult<UserProfile>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: NOT_CONFIGURED_MSG, code: 'NOT_CONFIGURED' };
  }
  const trimmed = displayName.trim();
  if (!trimmed) {
    return { data: null, error: 'Enter your display name to continue.', code: 'UNKNOWN' };
  }
  try {
    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          display_name: trimmed,
          currency: 'GBP',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      )
      .select('id, display_name, currency')
      .single();

    if (error || !data) {
      const detail = error?.message ? ` (${error.message})` : '';
      return {
        data: null,
        error: `Could not save your profile. Please try again.${detail}`,
        code: 'UNKNOWN',
      };
    }

    return {
      data: {
        id: data.id,
        displayName: trimmed,
        currency: 'GBP',
      },
      error: null,
    };
  } catch {
    return {
      data: null,
      error: 'Network error. Check your connection and try again.',
      code: 'NETWORK',
    };
  }
}

