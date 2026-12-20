import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadPeople } from './api';
import type { PersonNames } from './people';

const EMPTY: PersonNames = { profiles: {}, nicknames: {} };

/**
 * Names and my private nicknames (for this space) for a space's members, with a flag for "the
 * first answer is in". Names come from the last copy at once, so a face never starts as "عضو"
 * after the first visit. Keyed by the sorted ids, so the same people share one entry.
 */
export function usePeopleState(
  userIds: string[],
  myId: string | undefined,
  spaceId: string | undefined,
): { names: PersonNames; settled: boolean } {
  const key = [...userIds].sort().join(',');
  const enabled = !!myId && !!spaceId && key !== '';
  const query = useQuery({
    queryKey: queryKeys.people(myId ?? '', spaceId ?? '', key),
    queryFn: async () =>
      unwrap(await loadPeople(key.split(','), myId as string, spaceId as string)),
    enabled,
    ...cacheOptions('people'),
  });
  return { names: query.data ?? EMPTY, settled: !enabled || !query.isPending };
}

/** Names and my private nicknames for a space's members. Falls back to "عضو" until loaded. */
export function usePeople(
  userIds: string[],
  myId: string | undefined,
  spaceId: string | undefined,
): PersonNames {
  return usePeopleState(userIds, myId, spaceId).names;
}
