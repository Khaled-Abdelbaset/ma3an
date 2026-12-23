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
const SPACE_KINDS = [
  'today',
  'history',
  'appearance',
  'members',
  'people',
  'nicknameForMe',
  'sections',
  'room',
];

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

/**
 * `forgetSpace` a moment later, for a screen that is about to close: removing the entries while
 * the screen still observes them would make it fetch the space again.
 */
export function forgetSpaceLater(client: QueryClient, userId: string, spaceId: string, ms = 800) {
  setTimeout(() => void forgetSpace(client, userId, spaceId), ms);
}

/**
 * A habit or section of this space was added, edited or deleted here: everything that shows
 * them refetches (Today, the sections list, the home progress). Realtime would do the same a
 * moment later; this makes it immediate for the person who made the change.
 */
export function invalidateSpaceData(client: QueryClient, userId: string, spaceId: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.todayOf(userId, spaceId) }),
    client.invalidateQueries({ queryKey: queryKeys.sections(userId, spaceId) }),
    client.invalidateQueries({ queryKey: queryKeys.spaces(userId) }),
  ]);
}

/** Refetches my spaces and waits for it, so a screen opened next already finds the new space. */
export function refreshSpaces(client: QueryClient, userId: string) {
  return client.invalidateQueries({ queryKey: queryKeys.spaces(userId) });
}
