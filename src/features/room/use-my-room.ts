import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadMyRoomKept } from './local/room';

/** My Room, or null when I have none; undefined until known. Offline, as last seen (PB2). */
export function useMyRoom() {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.myRoom(userId),
    queryFn: async () => unwrap(await loadMyRoomKept(userId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
}
