import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from './keys';

/**
 * My name or photo changed: my profile entry and every place that shows me to others (the
 * spaces list faces, the people of each space) refetch.
 */
export function invalidateMyProfile(client: QueryClient, userId: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.profile(userId) }),
    client.invalidateQueries({ queryKey: queryKeys.spaces(userId) }),
    client.invalidateQueries({ queryKey: ['people', userId] }),
  ]);
}

/** The kinds whose key is `[kind, userId, spaceId, ...]`. */
const SPACE_KINDS = ['today', 'history', 'appearance', 'members', 'people', 'sections'];

/** Pure: does this key hold data of that space for that user? */
export function isSpaceKey(queryKey: readonly unknown[], userId: string, spaceId: string): boolean {
  return (
    typeof queryKey[0] === 'string' &&
    SPACE_KINDS.includes(queryKey[0]) &&
    queryKey[1] === userId &&
    queryKey[2] === spaceId
  );
}

/**
 * I left, was removed from, or the owner deleted this space: forget everything cached about it
 * (memory; the disk copy follows at the next save) and refresh the list of spaces.
 */
export function forgetSpace(client: QueryClient, userId: string, spaceId: string) {
  client.removeQueries({ predicate: (query) => isSpaceKey(query.queryKey, userId, spaceId) });
  return client.invalidateQueries({ queryKey: queryKeys.spaces(userId) });
}
