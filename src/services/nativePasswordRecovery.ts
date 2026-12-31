import type { Session } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

type RecoveryStatus = 'regular' | 'recovery' | 'unavailable';
type RecoveryMarker = 'pending' | 'completed';

const base64url = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function decodePayload(token: string) {
  const parts = token.split('.');
  const payload = parts[1] ?? '';
  if (parts.length !== 3 || !/^[\w-]+$/.test(payload) || payload.length % 4 === 1) return null;
  let bytes = '';
  let buffer = 0;
  let bits = 0;
  for (const char of payload) {
    buffer = (buffer << 6) | base64url.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes += String.fromCharCode((buffer >> bits) & 255);
    }
  }
  return JSON.parse(bytes) as { sub?: unknown; session_id?: unknown; amr?: unknown } | null;
}

export function isNativeRecoveryStorage() {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

export function readRecoveryIdentity(session: Pick<Session, 'access_token' | 'user'>) {
  if (!isNativeRecoveryStorage()) return null;
  try {
    // Use the SDK session's claims only to correlate local state. The API still authenticates the token.
    const claims = decodePayload(session.access_token);
    if (!claims || !session.user.id || claims.sub !== session.user.id
      || typeof claims.session_id !== 'string' || !uuid.test(claims.session_id)) return null;
    const methods: string[] = Array.isArray(claims.amr)
      ? claims.amr.map((entry: unknown) => (
        entry && typeof entry === 'object' && 'method' in entry && typeof entry.method === 'string' ? entry.method : ''
      ))
      : [];
    return { userId: session.user.id, sessionId: claims.session_id.toLowerCase(), methods };
  } catch {
    return null;
  }
}

function recoveryKey(sessionId: string) {
  return `zeal.auth.recovery.v1.${sessionId}`;
}

export async function restoreRecoveryStatus(session: Session): Promise<RecoveryStatus> {
  const identity = readRecoveryIdentity(session);
  if (!identity) return 'unavailable';
  try {
    const raw = await SecureStore.getItemAsync(recoveryKey(identity.sessionId));
    if (raw !== null) {
      const marker = JSON.parse(raw) as { userId?: unknown; status?: unknown } | null;
      if (marker?.userId !== identity.userId) return 'unavailable';
      if (marker.status === 'pending') return 'recovery';
      return marker.status === 'completed' ? 'regular' : 'unavailable';
    }
    if (identity.methods.includes('recovery')) return 'recovery';
    // An OTP claim is also used for email confirmation. Require positive evidence of password sign-in.
    return identity.methods.includes('password') && identity.methods.every((method) => method === 'password' || method === 'token_refresh')
      ? 'regular'
      : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function persistRecoveryStatus(session: Session, status: RecoveryMarker): Promise<boolean> {
  if (!isNativeRecoveryStorage()) return true;
  const identity = readRecoveryIdentity(session);
  if (!identity) return false;
  try {
    await SecureStore.setItemAsync(recoveryKey(identity.sessionId), JSON.stringify({ userId: identity.userId, status }));
    return true;
  } catch {
    return false;
  }
}

export async function forgetRecoveryForRemovedSession(raw: string | null): Promise<void> {
  if (!raw) return;
  try {
    const identity = readRecoveryIdentity(JSON.parse(raw));
    if (identity) await SecureStore.deleteItemAsync(recoveryKey(identity.sessionId));
  } catch {
    // A retained marker is scoped to the removed session and cannot grant access to another one.
  }
}
