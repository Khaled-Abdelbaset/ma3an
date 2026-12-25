import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { roomKeyStatus } from '@/features/room/sealed/room-actions';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';

import { cryptoSupported } from './primitives';

/** How often to look while the other phone has to act. */
const WAIT_MS = 15_000;

export function useRoomKeyStatus(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.roomKey(userId, spaceId),
    queryFn: () => roomKeyStatus(spaceId),
    enabled: !!userId && !!spaceId && cryptoSupported(),
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    refetchInterval: (query) => (query.state.data?.step === 'waiting' ? WAIT_MS : false),
  });
}
