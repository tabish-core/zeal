import Constants from 'expo-constants';

export interface PublicAppConfig {
  readonly supabaseUrl: string | null;
  readonly supabaseAnonKey: string | null;
  readonly apiBaseUrl: string | null;
  readonly useMocks: boolean;
}

function readString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  // Template placeholders (e.g. "<your-hono-api-url>") must never be treated
  // as configured values; otherwise fetches target unreachable hosts and the
  // failure looks like a data problem.
  if (trimmed.includes('<') || trimmed.includes('your-')) return null;
  return trimmed;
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
    useMocks: typeof rawUseMocks === 'boolean' ? rawUseMocks : false,
  };
}

