'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { pushToast, type ToastVariant } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';
import { useMode } from '@/components/ModeProvider';
import type { ApiErrorBody } from '@/lib/types';

/**
 * API client for `/api/**`. Every call attaches `Authorization: Bearer <privy_access_token>`
 * (the token Privy issues after login). Errors come back in Leash's envelope
 * `{ error: { code, message } }` and are surfaced as gradient toasts:
 *   402 → "Top up your Vibed API balance to continue."
 *   409 → "This virtual card is not ready or not switched on yet."
 *   401 → prompt to sign in again via Privy.
 */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly issues?: { path: string; message: string }[];

  constructor(status: number, code: string, message: string, issues?: { path: string; message: string }[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE' | 'PATCH';
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  /** Sandbox/Live context for the request (attached as X-Leash-Mode). */
  mode?: 'sandbox' | 'live';
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.mode) headers['X-Leash-Mode'] = opts.mode;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      cache: 'no-store',
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the Leash API. Check your connection and try again.');
  }

  let parsed: (ApiErrorBody & Record<string, unknown>) | null = null;
  try {
    parsed = (await res.json()) as ApiErrorBody & Record<string, unknown>;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const code = parsed?.error?.code ?? `HTTP_${res.status}`;
    const message = parsed?.error?.message ?? `Request failed (HTTP ${res.status}).`;
    throw new ApiError(res.status, code, message, parsed?.error?.issues);
  }
  return parsed as T;
}

interface FriendlyCopy {
  title: string;
  message: string;
  variant: ToastVariant;
}

/** Standard copy for the errors a judge will actually meet. */
export function friendlyApiError(err: unknown): FriendlyCopy | null {
  if (!(err instanceof ApiError)) {
    if (err instanceof Error && err.message) {
      return { title: 'Something went wrong', message: err.message, variant: 'error' };
    }
    return null;
  }
  const detail = err.issues?.length ? err.issues.map((i) => `${i.path}: ${i.message}`).join(' · ') : null;
  switch (err.status) {
    case 401:
      return { title: 'Session expired', message: 'Sign in again to keep using your Firewall Console.', variant: 'error' };
    case 402:
      return { title: 'Vibed API balance low', message: 'Top up your Vibed API balance to continue.', variant: 'error' };
    case 409:
      return {
        title: 'Virtual card not ready',
        message: 'This virtual card is not ready or not switched on yet. It switches on a few minutes after its first top-up.',
        variant: 'warning',
      };
    case 404:
      return { title: 'Not found', message: 'That virtual card no longer exists for this account.', variant: 'error' };
    case 400:
      return { title: 'Check your input', message: detail ?? err.message, variant: 'warning' };
    case 503:
      if (err.code === 'SUPABASE_NOT_CONFIGURED' || err.code === 'UNAUTHORIZED') {
        return {
          title: 'Backend not connected',
          message: 'The server is missing Supabase / Privy configuration. Set the env vars in .env.local and restart.',
          variant: 'error',
        };
      }
      return { title: 'Service unavailable', message: err.message, variant: 'error' };
    case 429:
      return { title: 'Too many requests', message: 'Give it a moment and try again.', variant: 'warning' };
    case 0:
      return { title: 'Network error', message: err.message, variant: 'error' };
    default:
      if (err.status >= 500) return { title: 'Server error', message: err.message, variant: 'error' };
      return { title: 'Request failed', message: detail ?? err.message, variant: 'error' };
  }
}

export interface QueryState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  refreshing: boolean;
  lastUpdated: number | null;
  refresh: () => Promise<void>;
}

export interface QueryOptions {
  /** Poll interval in ms (null disables). */
  interval?: number | null;
  enabled?: boolean;
  /** Notify errors with toasts (default true only for non-401 during polls). */
  quiet?: boolean;
}

/**
 * A 401 burst (several queries failing in the same instant) must surface as ONE
 * "Session expired" toast and ONE re-login attempt, not one per request. Both
 * are throttled module-wide with a cooldown window.
 */
const SESSION_EXPIRED_COOLDOWN_MS = 10_000;
let lastSessionExpiredToastAt = 0;
let reloginTimer: number | null = null;

function pushSessionExpiredToastOnce() {
  const now = Date.now();
  if (now - lastSessionExpiredToastAt < SESSION_EXPIRED_COOLDOWN_MS) return;
  lastSessionExpiredToastAt = now;
  pushToast({ title: 'Session expired', message: 'Sign in again to keep using your Firewall Console.', variant: 'error' });
}

function scheduleReloginOnce(login: () => void) {
  if (reloginTimer != null) return;
  reloginTimer = window.setTimeout(() => {
    reloginTimer = null;
    login();
  }, 400);
}

export function useApi() {
  const { getAccessToken, status, login, provider } = useAuth();
  const { mode } = useMode();
  const loginRef = useRef(login);
  loginRef.current = login;

  const request = useCallback(
    async <T>(path: string, opts: RequestOptions = {}): Promise<T> => {
      if (status !== 'authenticated') {
        throw new ApiError(401, 'NO_SESSION', 'Sign in to continue.');
      }
      const token = await getAccessToken();
      if (!token) {
        throw new ApiError(401, 'NO_TOKEN', 'Sign in again to continue.');
      }
      try {
        return await apiRequest<T>(path, { ...opts, token, mode });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          // Privy session expired: one toast + one re-login for the whole burst.
          pushSessionExpiredToastOnce();
          if (provider === 'privy') scheduleReloginOnce(() => loginRef.current());
        }
        throw err;
      }
    },
    [getAccessToken, status, provider, mode],
  );

  return { request };
}

/**
 * Data hook with polling + focus refresh. Keeps the previous data while
 * refreshing so counters never flicker.
 */
export function useApiQuery<T>(path: string | null, options: QueryOptions = {}): QueryState<T> {
  const { request } = useApi();
  const { interval = null, enabled = true, quiet = false } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(!!path && enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const hasData = useRef(false);

  const run = useCallback(
    async (background: boolean) => {
      if (!path) return;
      try {
        if (background) setRefreshing(true);
        const result = await request<T>(path);
        setData(result);
        setError(null);
        hasData.current = true;
        setLastUpdated(Date.now());
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const apiErr = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', (err as Error).message);
        setError(apiErr);
        if (!quiet && apiErr.status !== 401) {
          const copy = friendlyApiError(apiErr);
          if (copy && !hasData.current) pushToast({ ...copy, variant: copy.variant, duration: 6000 });
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [path, quiet, request],
  );

  const refresh = useCallback(async () => {
    await run(true);
  }, [run]);

  useEffect(() => {
    if (!path || !enabled) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    hasData.current = false;
    setLoading(true);
    void run(false);
    let timer: number | null = null;
    if (interval) timer = window.setInterval(() => void run(true), interval);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (timer) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [path, enabled, interval, run]);

  return { data, error, loading: loading && !data, refreshing, lastUpdated, refresh };
}

export function notifyApiError(err: unknown) {
  const copy = friendlyApiError(err);
  if (copy) pushToast(copy);
  else if (err instanceof Error && err.message) pushToast({ title: 'Something went wrong', message: err.message, variant: 'error' });
}

/** Cross-page refresh signal: a completed hosted checkout (shell-level modal) tells every console page to re-query. */
const LEASH_REFRESH_EVENT = 'leash:refresh';

export function broadcastLeashRefresh() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(LEASH_REFRESH_EVENT));
}

/** Re-runs `handler` (kept fresh in a ref) whenever a checkout completes anywhere in the console. */
export function useLeashRefresh(handler: () => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const listener = () => ref.current();
    window.addEventListener(LEASH_REFRESH_EVENT, listener);
    return () => window.removeEventListener(LEASH_REFRESH_EVENT, listener);
  }, []);
}
