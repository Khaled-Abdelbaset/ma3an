import { toLocalDateString } from '@/lib/date';

import { kindOf, type QueryKind } from './keys';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How long each kind of data is trusted (docs/DATA_LAYER.md §4).
 *  - `staleTime`: shown without a background check for this long
 *  - `maxAge`: how long the copy on the phone's disk is trusted after a restart (`null` = never
 *    written to disk)
 * `gcTime` follows `maxAge` for persisted kinds, as TanStack advises, and is short otherwise.
 */
export type CachePolicy = { staleTime: number; maxAge: number | null };

export const CACHE_POLICY: Record<QueryKind, CachePolicy> = {
  spaces: { staleTime: 30 * SECOND, maxAge: 7 * DAY },
  // Check-ins are what a partner changed seconds ago: always revalidate, trust the disk copy 24 h.
  today: { staleTime: 0, maxAge: DAY },
  history: { staleTime: 5 * MINUTE, maxAge: DAY },
  appearance: { staleTime: 5 * MINUTE, maxAge: 7 * DAY },
  members: { staleTime: MINUTE, maxAge: 7 * DAY },
  people: { staleTime: 10 * MINUTE, maxAge: 7 * DAY },
  // The partner can change it at any time and it is theirs: always revalidate, never on disk.
  nicknameForMe: { staleTime: 0, maxAge: null },
  profile: { staleTime: 10 * MINUTE, maxAge: 7 * DAY },
  sections: { staleTime: MINUTE, maxAge: 7 * DAY },
  // Memory only. A signed link lives an hour, so it is refreshed well before.
  photo: { staleTime: 50 * MINUTE, maxAge: null },
  avatar: { staleTime: 50 * MINUTE, maxAge: null },
  // Forms start from the server value.
  habit: { staleTime: 0, maxAge: null },
  settings: { staleTime: MINUTE, maxAge: null },
  consents: { staleTime: MINUTE, maxAge: null },
  backup: { staleTime: MINUTE, maxAge: null },
  // Private Room messages never go to disk (owner decision 5).
  room: { staleTime: 0, maxAge: null },
  // Moods are as private as messages.
  status: { staleTime: 0, maxAge: null },
  // Public art and titles, so old stickers draw offline. A new pack shows within minutes.
  stickerPacks: { staleTime: 5 * MINUTE, maxAge: 7 * DAY },
  // A public list that changes a few times a year.
  stickerLibrary: { staleTime: DAY, maxAge: 7 * DAY },
};

/** The longest `maxAge` of any kind: the disk copy as a whole is never trusted longer. */
export const MAX_PERSIST_AGE = 7 * DAY;

const MEMORY_GC = 10 * MINUTE;

/** Query options for a kind: `staleTime` and a `gcTime` that outlives the disk copy. */
export function cacheOptions(kind: QueryKind): { staleTime: number; gcTime: number } {
  const policy = CACHE_POLICY[kind];
  return { staleTime: policy.staleTime, gcTime: policy.maxAge ?? MEMORY_GC };
}

/** Kinds that may be written to disk. Everything else (and anything unknown) stays in memory. */
export const PERSISTED_KINDS: readonly QueryKind[] = (
  Object.keys(CACHE_POLICY) as QueryKind[]
).filter((kind) => CACHE_POLICY[kind].maxAge !== null);

/**
 * The `meta` that marks a query as private: it is never written to disk, whatever its kind.
 * Use it for anything more sensitive than habit counts (docs/DATA_LAYER.md §9).
 */
export const PRIVATE_META = { private: true } as const;

type Persistable = { queryKey: readonly unknown[]; meta?: Record<string, unknown> | undefined };

/**
 * May this query be written to disk? Only an allowlisted kind, never a private one, and for
 * `today` only the current local day's entry (yesterday's check-ins are no use after midnight).
 */
export function isPersistable(query: Persistable, now: Date = new Date()): boolean {
  if (query.meta?.private === true) return false;
  const kind = kindOf(query.queryKey);
  if (kind === null || !PERSISTED_KINDS.includes(kind)) return false;
  if (kind === 'today') return query.queryKey[3] === toLocalDateString(now);
  return true;
}

/** Has a disk copy of this key outlived its kind's `maxAge`? */
export function isExpired(
  queryKey: readonly unknown[],
  dataUpdatedAt: number,
  now: number,
): boolean {
  const kind = kindOf(queryKey);
  const maxAge = kind ? CACHE_POLICY[kind]?.maxAge : null;
  if (maxAge == null) return true;
  return now - dataUpdatedAt > maxAge;
}
