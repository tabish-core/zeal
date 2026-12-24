import Constants from 'expo-constants';

export interface PublicAppConfig {
  readonly supabaseUrl: string | null;
  readonly supabaseAnonKey: string | null;
  readonly apiBaseUrl: string | null;
  readonly useMocks: boolean;
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

/**
 * Reads public client configuration injected via app.config.ts `extra`.
 * Server-only secrets (e.g. service-role keys) must never be placed here.
 */
export function getPublicConfig(): PublicAppConfig {
  const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  const rawUseMocks = extra.useMocks;

  return {
    supabaseUrl: readString(extra.supabaseUrl),
    supabaseAnonKey: readString(extra.supabaseAnonKey),
    apiBaseUrl: readString(extra.apiBaseUrl),
    useMocks: typeof rawUseMocks === 'boolean' ? rawUseMocks : true,
  };
}

