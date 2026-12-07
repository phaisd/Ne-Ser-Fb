import { getErrorMessage } from './error';

export interface ApiJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

/**
 * Typed JSON API helper that consistently parses responses and extracts error messages.
 */
export async function apiFetchJson<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit
): Promise<ApiJsonResult<T>> {
  try {
    const res = await fetch(url, init);
    let parsed: (T & { success?: boolean; error?: string }) | null = null;
    try {
      parsed = (await res.json()) as T & { success?: boolean; error?: string };
    } catch {
      parsed = null;
    }

    if (!res.ok || parsed?.success === false) {
      return {
        ok: false,
        status: res.status,
        data: parsed,
        error: parsed?.error || `HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: getErrorMessage(err),
    };
  }
}

export function apiPostJson<T = Record<string, unknown>>(
  url: string,
  body: unknown,
  headers?: HeadersInit
): Promise<ApiJsonResult<T>> {
  return apiFetchJson<T>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}
