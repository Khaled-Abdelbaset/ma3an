import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

/** Everything that copies a message's words apart from the chat: fetch it again. */
export function refreshDerived(client: QueryClient, userId: string, spaceId: string) {
  for (const queryKey of [
    queryKeys.roomPins(userId, spaceId),
    queryKeys.roomStars(userId, spaceId),
    queryKeys.roomPhotos(userId, spaceId),
    queryKeys.roomQuotedOf(userId, spaceId),
    queryKeys.roomSearchOf(userId, spaceId),
    queryKeys.roomAroundOf(userId, spaceId),
  ]) {
    void client.invalidateQueries({ queryKey });
  }
}
