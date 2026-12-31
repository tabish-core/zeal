import { getPublicConfig } from '@/services/config/env';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  readonly accessToken?: string | null;
  readonly signal?: AbortSignal;
}

/**
 * Central HTTP boundary for the Hono API. Nothing else in the app should call `fetch`.
 */
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { apiBaseUrl } = getPublicConfig();
  if (!apiBaseUrl) {
    throw new ApiError('API base URL is not configured.', 0);
  }

  const normalizedBase = apiBaseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  const response = await fetch(`${normalizedBase}${normalizedPath}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  if (!response.ok) {
    throw new ApiError(`Request failed with status ${response.status}.`, response.status);
  }

  return (await response.json()) as T;
}

export async function apiFetchData<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await apiFetch<{ readonly data: T }>(path, options);
  return response.data;
}