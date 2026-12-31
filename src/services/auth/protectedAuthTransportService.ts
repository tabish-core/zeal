type AuthWrite = 'password' | 'signOut';

interface AuthWriteGuard {
  readonly operation: AuthWrite;
  readonly accessToken: string;
  readonly isCurrent: () => boolean;
}

let activeWrite: AuthWriteGuard | undefined;

export async function runProtectedAuthWrite<T>(guard: AuthWriteGuard, write: () => Promise<T>): Promise<T> {
  if (activeWrite || !guard.isCurrent()) throw new Error('The authentication request is no longer current.');
  activeWrite = guard;
  try {
    return await write();
  } finally {
    activeWrite = undefined;
  }
}

export async function fetchWithAuthWriteGuard(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = typeof input !== 'string' && 'method' in input ? input : undefined;
  const url = typeof input === 'string' ? input : request?.url ?? String(input);
  const method = init?.method ?? request?.method;
  const path = url.split('?')[0];
  const operation = method === 'PUT' && path.endsWith('/auth/v1/user') ? 'password'
    : method === 'POST' && path.endsWith('/auth/v1/logout') ? 'signOut'
    : undefined;
  if (!operation) return fetch(input, init);

  const guard = activeWrite;
  const authorization = new Headers(init?.headers ?? request?.headers).get('Authorization');
  if (guard?.operation !== operation || !guard.isCurrent() || authorization !== `Bearer ${guard.accessToken}`) {
    throw new Error('The authentication request is no longer current.');
  }

  const response = await fetch(input, init);
  if (!guard.isCurrent()) throw new Error('The authentication request is no longer current.');
  return response;
}
