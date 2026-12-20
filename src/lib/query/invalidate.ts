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
