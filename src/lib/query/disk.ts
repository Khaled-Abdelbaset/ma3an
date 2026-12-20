import type { PersistedClient } from '@tanstack/react-query-persist-client';

import { isExpired, isPersistable } from './policy';

/** A Supabase signed link: valid for an hour only, so it must never be read back from disk. */
export function isSignedLink(value: unknown): boolean {
  return typeof value === 'string' && value.includes('/storage/v1/object/sign/');
}

/**
 * A copy of `value` without signed links: an `avatarUrl` becomes null (initials until the next
 * fetch, which signs a fresh link), any other signed value is dropped. Plain Google photo links
 * do not expire and stay.
 */
export function stripSignedLinks<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => stripSignedLinks(item)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isSignedLink(item)) {
        if (key === 'avatarUrl') out[key] = null;
        continue;
      }
      out[key] = stripSignedLinks(item);
    }
    return out as T;
  }
  return value;
}

/**
 * What goes to disk: only allowlisted, non-private, successfully loaded queries, without signed
 * links, and never mutations. The same filter is applied again on read (`pruneExpired`), so a
 * stale key from an older build cannot slip back in.
 */
export function selectForDisk(client: PersistedClient, now: Date = new Date()): PersistedClient {
  const queries = client.clientState.queries
    .filter((q) => q.state.status === 'success' && isPersistable(q, now))
    .map((q) => ({ ...q, state: { ...q.state, data: stripSignedLinks(q.state.data) } }));
  return { ...client, clientState: { mutations: [], queries } };
}

/** Drops entries older than their kind's `maxAge`, or no longer allowed, when reading from disk. */
export function pruneExpired(client: PersistedClient, now: Date = new Date()): PersistedClient {
  const queries = client.clientState.queries.filter(
    (q) => isPersistable(q, now) && !isExpired(q.queryKey, q.state.dataUpdatedAt, now.getTime()),
  );
  return { ...client, clientState: { mutations: [], queries } };
}
