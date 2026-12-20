/**
 * Which failures are worth another try. Pure, so it can be tested without a network.
 *  - Retry: the request never reached the server (a network failure) and server errors (5xx),
 *    with the backoff from the client defaults.
 *  - Never retry: sign-in problems, permission (RLS 42501, PostgREST PGRST301) or any other 4xx;
 *    asking again returns the same answer and, for auth, only adds load.
 * Mutations never retry at all (`bump_checkin` must not be applied twice).
 */
export const MAX_QUERY_RETRIES = 2;

type Failure = { status?: unknown; code?: unknown; message?: unknown; name?: unknown };

const NETWORK_WORDS = ['network request failed', 'failed to fetch', 'network error', 'timeout'];

function statusOf(error: Failure): number | null {
  const status = typeof error.status === 'number' ? error.status : Number(error.status);
  return Number.isFinite(status) && status > 0 ? status : null;
}

/** Is this failure a permission or sign-in refusal? */
export function isAuthOrPermissionError(error: unknown): boolean {
  const e = (error ?? {}) as Failure;
  const code = String(e.code ?? '');
  if (code === '42501' || code.startsWith('PGRST3')) return true;
  const status = statusOf(e);
  return status === 401 || status === 403;
}

/**
 * `offline` is the app's own state (`isOnline()` is false): the API functions return translated
 * messages, so a request that never reached the server is recognised by the connectivity wrapper
 * around `fetch` rather than by the text of the message.
 */
export function shouldRetryQuery(failureCount: number, error: unknown, offline = false): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  if (isAuthOrPermissionError(error)) return false;
  const e = (error ?? {}) as Failure;
  const status = statusOf(e);
  if (status !== null) return status >= 500;
  if (typeof e.code === 'string' && /^(4\d\d|P0001|23\d{3}|42\d{3}|PGRST[12]\d\d)/.test(e.code)) {
    return false;
  }
  if (offline) return true;
  const message = String(e.message ?? '').toLowerCase();
  return NETWORK_WORDS.some((word) => message.includes(word));
}
