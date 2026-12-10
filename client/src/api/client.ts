import type { User } from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

type Session = { user: User; accessToken: string };

let accessToken: string | null = null;
let onSession: (user: User | null) => void = () => {};
export const subscribeSession = (fn: (user: User | null) => void) => (onSession = fn);

export const setSession = (s: Session | null) => {
  accessToken = s?.accessToken ?? null;
  onSession(s?.user ?? null);
};

async function request<T>(path: string, method: string, body: unknown): Promise<[Response, T | null]> {
  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      ...(accessToken && { authorization: `Bearer ${accessToken}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  return [res, json];
}

let refreshing: Promise<boolean> | null = null;
/** Exchanges the httpOnly refresh cookie for a new access token; concurrent callers share one request. */
export function refreshSession() {
  refreshing ??= request<{ data: Session }>('/auth/refresh', 'POST', undefined)
    .then(([res, json]) => {
      setSession(res.ok && json ? json.data : null);
      return res.ok;
    })
    .catch(() => false)
    .finally(() => (refreshing = null));
  return refreshing;
}

export async function api<T>(
  path: string,
  { method = 'GET', body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  let [res, json] = await request<T>(path, method, body);
  if (res.status === 401 && accessToken && !path.startsWith('/auth/') && (await refreshSession()))
    [res, json] = await request<T>(path, method, body);
  if (!res.ok) {
    const e = (json as { error?: { code: string; message: string; details?: [] } } | null)?.error;
    throw new ApiError(res.status, e?.code ?? 'ERROR', e?.message ?? 'Request failed', e?.details);
  }
  return json as T;
}

export const qs = (params: Record<string, string | number | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};
