export const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

let sessionAccessToken: string | null = null;
let refreshInFlight: Promise<string> | null = null;

type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
};

const performRequest = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const headers = new Headers(init?.headers ?? {});
  if (init?.body && !headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
    credentials: 'include',
  });

  const data = await parseBody(response);
  if (!response.ok) {
    const normalized = (data ?? {}) as ApiErrorResponse;
    throw new ApiError(
      normalized.error?.message ?? 'Request failed',
      response.status,
      normalized.error?.code ?? 'REQUEST_FAILED',
      normalized.error?.details,
    );
  }

  return data as T;
};

export const apiFetch = <T>(path: string, init?: RequestInit): Promise<T> => performRequest<T>(path, init);

export const setSessionAccessToken = (token: string | null) => {
  sessionAccessToken = token;
};

export const getSessionAccessToken = () => sessionAccessToken;

const refreshSession = async () => {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await performRequest<unknown>('/api/v1/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({}),
        });
        const accessToken =
          typeof response === 'object' && response && 'accessToken' in response && typeof response.accessToken === 'string'
            ? response.accessToken
            : null;

        if (!accessToken) {
          sessionAccessToken = null;
          throw new ApiError('Authentication refresh failed', 401, 'REFRESH_FAILED');
        }

        sessionAccessToken = accessToken;
        return accessToken;
      } catch (error) {
        sessionAccessToken = null;
        throw error;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
};

export const isAuthError = (error: unknown) => error instanceof ApiError && error.status === 401;

export const authedApiFetch = async <T>(path: string, tokenOrInit?: string | RequestInit, maybeInit?: RequestInit): Promise<T> => {
  const explicitToken = typeof tokenOrInit === 'string' && tokenOrInit.trim().length > 0 ? tokenOrInit : null;
  const init = (typeof tokenOrInit === 'string' ? maybeInit : tokenOrInit) ?? {};

  const withToken = async (token: string) =>
    performRequest<T>(path, {
      ...init,
      headers: {
        ...(init.headers ?? {}),
        Authorization: `Bearer ${token}`,
      },
    });

  try {
    const token = explicitToken ?? sessionAccessToken ?? (await refreshSession());
    return await withToken(token);
  } catch (error) {
    if (!isAuthError(error)) {
      throw error;
    }

    const token = await refreshSession();
    return withToken(token);
  }
};
