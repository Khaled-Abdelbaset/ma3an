import { onlineManager, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';

import { queryKeys } from '@/lib/query/keys';
import { PRIVATE_META } from '@/lib/query/policy';

import type { Outgoing } from '../types';
import * as outbox from './outbox';
import type { LocalPhoto, LocalVoice, SoundItem } from './logic';

const NONE: Outgoing[] = [];

/** The Room's photos, voice notes and sounds on their way, and how to send them. */
export function useMediaOutbox(userId: string, spaceId: string) {
  const client = useQueryClient();
  const pending = useQuery({
    queryKey: queryKeys.roomMediaOutbox(userId, spaceId),
    queryFn: () => NONE,
    enabled: false,
    gcTime: Infinity,
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const room = useMemo(() => ({ client, userId, spaceId }), [client, userId, spaceId]);

  useEffect(
    () =>
      onlineManager.subscribe((online) => {
        if (online) void outbox.retryAllMedia(room);
      }),
    [room],
  );

  return {
    pending: pending.data ?? NONE,
    sendPhoto: useCallback((photo: LocalPhoto) => void outbox.sendPhoto(room, photo), [room]),
    sendVoice: useCallback((voice: LocalVoice) => void outbox.sendVoice(room, voice), [room]),
    sendSound: useCallback((sound: SoundItem) => void outbox.sendSound(room, sound), [room]),
    retry: useCallback((clientId: string) => void outbox.retryMedia(room, clientId), [room]),
    discard: useCallback((clientId: string) => outbox.discardMedia(room, clientId), [room]),
  };
}
