const BASE = import.meta.env["VITE_API_URL"] ?? 'http://localhost:3008/api/v1';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

function requestHeaders(options?: RequestInit, token?: string | null, isUpload = false): Headers {
  const headers = new Headers(options?.headers);
  if (!isUpload && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  // The active ORIGIN session is the source of truth for protected API requests.
  // Set it after caller headers so an empty/stale Authorization value cannot shadow it.
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

async function throwApiError(response: Response, token: string | null): Promise<never> {
  const body = await response.json().catch(() => ({}));
  const payload = body as { message?: unknown };
  if (response.status === 401 && token && typeof window !== 'undefined') {
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('refresh_token');
  }
  const message = response.status === 401
    ? 'Your session has expired or is no longer valid. Please sign in again.'
    : getErrorMessage(payload.message) ?? `Request failed (${response.status})`;
  throw new ApiError(message, response.status);
}

function getErrorMessage(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value;
  if (Array.isArray(value)) {
    const messages = value.map(getErrorMessage).filter((message): message is string => Boolean(message));
    return messages.length ? messages.join(', ') : undefined;
  }
  if (value && typeof value === 'object' && 'message' in value) {
    return getErrorMessage((value as { message?: unknown }).message);
  }
  return undefined;
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const token = typeof window === 'undefined' ? null : sessionStorage.getItem('access_token');
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: requestHeaders(options, token),
  });
  if (!res.ok) return throwApiError(res, token);
  if (res.status === 204) return undefined as T;
  const payload: unknown = await res.json();
  if (
    payload &&
    typeof payload === 'object' &&
    'success' in payload &&
    (payload as { success?: unknown }).success === true &&
    'data' in payload
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export async function apiUpload<T>(path: string, body: FormData, method: 'POST' | 'PATCH' = 'POST'): Promise<T> {
  const token = typeof window === 'undefined' ? null : sessionStorage.getItem('access_token');
  const res = await fetch(`${BASE}${path}`, {
    method, credentials: 'include', body,
    headers: requestHeaders(undefined, token, true),
  });
  if (!res.ok) return throwApiError(res, token);
  const payload: unknown = await res.json();
  if (payload && typeof payload === 'object' && 'success' in payload && (payload as { success?: unknown }).success === true && 'data' in payload) return (payload as { data: T }).data;
  return payload as T;
}

export { BASE };
