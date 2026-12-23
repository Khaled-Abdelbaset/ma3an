import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadMyRoom } from './room-api';

/** My Room, or null when I have none; undefined until known. Memory only. */
export function useMyRoom() {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.myRoom(userId),
    queryFn: async () => unwrap(await loadMyRoom(userId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
}
