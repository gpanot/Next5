/** The connect screen's calls to /api/oauth/*. Errors come back as values: the screen says them in place. */

export type ConnectWorkspace = { id: string; name: string; note: string | null };
/** `email` and `workspaces` only when signed in. */
export type ConnectInfo = { clientName: string; redirectHost: string; email?: string; workspaces?: ConnectWorkspace[] };
export type ApiFailure = { ok: false; status: number; code: string; message: string };
export type ApiAnswer<T> = { ok: true; data: T } | ApiFailure;

const OFFLINE = 'Could not reach Next5. Check your connection and try again.';

/** The query Claude opened /oauth/authorize with. */
export const oauthQuery = (): URLSearchParams => {
  const q = new URLSearchParams(window.location.search);
  // An old sign-in link put its own token here.
  q.delete('token');
  return q;
};

const call = async <T>(path: string, token: string | null, init: RequestInit): Promise<ApiAnswer<T>> => {
  const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(path, { ...init, headers }).catch(() => null);
  const body: unknown = res ? await res.json().catch(() => null) : null;
  if (res?.ok && body) return { ok: true, data: body as T };
  const failed = body as { error?: string; message?: string } | null;
  return { ok: false, status: res?.status ?? 0, code: failed?.error ?? '', message: failed?.message ?? OFFLINE };
};

export const getConnectInfo = (token: string | null) => call<ConnectInfo>(`/api/oauth/authorize?${oauthQuery().toString()}`, token, { method: 'GET' });

/** POSTs the /authorize query with `extra`. */
export const postConnect = <T>(path: string, extra: Record<string, unknown>, token: string | null = null) =>
  call<T>(path, token, { method: 'POST', body: JSON.stringify({ ...Object.fromEntries(oauthQuery()), ...extra }) });
