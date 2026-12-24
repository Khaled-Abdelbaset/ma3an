import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';

import { getLockState } from './api';
import type { LockState } from './logic';

/** How often the lock screen looks for the partner's reset or their request. */
const REFRESH_MS = 15_000;

class LockError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

/**
 * The lock of one Room, asked fresh each time a Room screen opens. Memory only. `poll` keeps
 * looking while the question is on screen.
 */
export function useLockState(spaceId: string, { poll }: { poll: boolean }) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery<LockState, LockError>({
    queryKey: queryKeys.roomLock(userId, spaceId),
    queryFn: async () => {
      const result = await getLockState(spaceId);
      if (result.error !== null) throw new LockError(result.error, result.code);
      return result.data;
    },
    enabled: !!userId,
    ...cacheOptions('room'),
    refetchOnMount: 'always',
    refetchInterval: (query) => (poll && query.state.data?.hasLock ? REFRESH_MS : false),
  });
}
