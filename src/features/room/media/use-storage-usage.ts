import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadStorageUsage } from './api';

export function useStorageUsage(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.roomStorage(userId, spaceId),
    queryFn: async () => unwrap(await loadStorageUsage(spaceId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
}
