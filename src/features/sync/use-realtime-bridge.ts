import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { startRealtimeBridge } from '@/lib/realtime';

/** Mounted once for the signed-in app: keeps the query cache in step with Realtime. */
export function useRealtimeBridge() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    return startRealtimeBridge(queryClient, userId);
  }, [queryClient, userId]);
}
