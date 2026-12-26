import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useSession } from '@/features/auth/session-provider';

import { watchForReturns } from './catch-up';

/** Mounted once for the signed-in app: what changed while it was away reaches the Room. */
export function useRoomFreshness() {
  const userId = useSession().session?.user.id;
  const client = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    return watchForReturns(client, userId);
  }, [client, userId]);
}
