// HTTP client for the external admin-api. All requests send credentials so the
// HttpOnly session cookie is included; non-GET requests carry X-CSRF-Token and
// sensitive mutations add a single-use X-Step-Up-Token.

export class ApiError extends Error {
  status: number;
  code: string;
  extra: Record<string, unknown>;

  constructor(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  stepUpToken?: string | null;
  skipCsrf?: boolean;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'rate_limited' && typeof error.extra.retry_after_seconds === 'number') {
      return `${error.message} Try again in ${error.extra.retry_after_seconds}s.`;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred.';
}

export class ApiClient {
  private readonly baseUrl: string;
  private csrfToken: string | null = null;
  onUnauthorized: (() => void) | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  setCsrfToken(token: string | null): void {
    this.csrfToken = token;
  }

  getCsrfToken(): string | null {
    return this.csrfToken;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && !options.skipCsrf && this.csrfToken) {
      headers['X-CSRF-Token'] = this.csrfToken;
    }
    if (options.stepUpToken) {
      headers['X-Step-Up-Token'] = options.stepUpToken;
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        credentials: 'include',
        cache: 'no-store',
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
    } catch {
      throw new ApiError(
        0,
        'network_error',
        'Could not reach the admin API. Check your connection and try again.',
      );
    }

    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      const payload =
        data !== null && typeof data === 'object' && !Array.isArray(data)
          ? (data as Record<string, unknown>)
          : {};
      const rawError =
        payload.error !== null && typeof payload.error === 'object' && !Array.isArray(payload.error)
          ? (payload.error as Record<string, unknown>)
          : {};
      const code = typeof rawError.code === 'string' ? rawError.code : `http_${response.status}`;
      let message =
        typeof rawError.message === 'string' ? rawError.message : `Request failed (HTTP ${response.status}).`;
      if (response.status === 404 && !rawError.code) {
        message =
          'The admin API endpoint was not found (HTTP 404). The admin-api function may not be deployed yet or the API URL could be wrong.';
      }
      const extra: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(rawError)) {
        if (key !== 'code' && key !== 'message') extra[key] = value;
      }
      if (
        response.status === 401 &&
        (code === 'unauthorized' || code === 'session_expired' || code === 'session_revoked') &&
        !options.skipCsrf &&
        path !== '/session'
      ) {
        this.onUnauthorized?.();
      }
      throw new ApiError(response.status, code, message, extra);
    }

    if (data === null) {
      throw new ApiError(500, 'invalid_response', 'The admin API returned an unreadable response.');
    }
    return data as T;
  }
}
