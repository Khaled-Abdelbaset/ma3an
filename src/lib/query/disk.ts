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

/**
 * Android's AsyncStorage keeps the whole cache in one row, and a row over about 2 MB cannot be
 * read back (CursorWindow). Stay far under it.
 */
export const MAX_DISK_BYTES = 1_000_000;

/** What goes first when the copy is too big: the biggest, most easily rebuilt data. */
const DROP_ORDER = [
  'history',
  'people',
  'sections',
  'appearance',
  'members',
  'today',
  'profile',
  'spaces',
];

export type SizeResult = { client: PersistedClient; text: string; dropped: string[] };

/**
 * Serializes the copy and, while it is over `maxBytes`, drops the largest entry of the next kind
 * in `DROP_ORDER`. Returns the text to write and the kinds that were dropped (kinds only, never
 * data: this is what may be logged).
 */
export function fitToSize(client: PersistedClient, maxBytes: number = MAX_DISK_BYTES): SizeResult {
  let current = client;
  let text = JSON.stringify(current);
  const dropped: string[] = [];
  for (const kind of DROP_ORDER) {
    while (text.length > maxBytes) {
      const sizes = current.clientState.queries
        .map((q, index) => ({
          index,
          kind: q.queryKey[0],
          size: JSON.stringify(q.state.data).length,
        }))
        .filter((q) => q.kind === kind)
        .sort((a, b) => b.size - a.size);
      if (sizes.length === 0) break;
      const drop = sizes[0].index;
      current = {
        ...current,
        clientState: {
          ...current.clientState,
          queries: current.clientState.queries.filter((_, i) => i !== drop),
        },
      };
      dropped.push(kind);
      text = JSON.stringify(current);
    }
    if (text.length <= maxBytes) break;
  }
  return { client: current, text, dropped };
}

/** Does a parsed disk copy have the shape the persister needs? */
export function isPersistedClient(value: unknown): value is PersistedClient {
  const v = value as Partial<PersistedClient> | null;
  return (
    !!v &&
    typeof v === 'object' &&
    typeof v.timestamp === 'number' &&
    typeof v.buster === 'string' &&
    !!v.clientState &&
    Array.isArray(v.clientState.queries)
  );
}
