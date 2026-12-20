import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { t } from '@/i18n';
import { toLocalDateString } from '@/lib/date';
import { isOnline, useIsOnline } from '@/lib/query/connectivity';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadToday } from './api';
import { tapMutationOptions } from './tap-mutation';
import type { HabitRow } from './types';

/**
 * The Today screen's data for one space, one cache entry per local day shared by every screen
 * that shows it (the space screen and the misbaha). It opens from the last copy at once, is
 * revalidated in the background and patched live by the Realtime bridge (`lib/realtime.ts`).
 * Taps update the cache first; if one fails everything is reloaded from the server and
 * `error` holds the translated message.
 */
export function useToday(spaceId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const online = useIsOnline();
  const [day, setDay] = useState(() => toLocalDateString());
  const dayRef = useRef(day);
  const [actionError, setActionError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.today(userId ?? '', spaceId, day),
    queryFn: async () => unwrap(await loadToday(spaceId, day)),
    enabled: !!userId,
    ...cacheOptions('today'),
  });
  const { refetch } = query;

  useEffect(() => {
    dayRef.current = day;
  }, [day]);

  // A new local day starts at midnight: switch to it when the app comes back or the clock
  // passes. The new day is a new cache key, so it loads by itself.
  useEffect(() => {
    function refreshDay() {
      const today = toLocalDateString();
      if (today !== dayRef.current) {
        dayRef.current = today;
        setDay(today);
      }
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshDay();
    });
    const interval = setInterval(refreshDay, 60_000);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, []);

  const reload = useCallback(async () => {
    const result = await refetch();
    return result.status === 'success';
  }, [refetch]);

  // A tap is a mutation: see `tapMutationOptions` for the optimistic update and the rollback.
  const tap = useMutation(
    tapMutationOptions({
      client: queryClient,
      userId: userId ?? '',
      spaceId,
      setError: setActionError,
    }),
  );
  const { mutateAsync } = tap;

  const bump = useCallback(
    async (habit: HabitRow, delta: number) => {
      if (!userId) return;
      // Check-ins stay impossible offline (owner decision 4): a queued tap could land on the
      // wrong day or after I was removed. Say so kindly instead of showing a count that will not save.
      if (!isOnline()) {
        setActionError(t('offline.tapBlocked'));
        return;
      }
      // The error is shown from `onError`; a tap never throws into the screen.
      await mutateAsync({ habit, delta, day: dayRef.current }).catch(() => undefined);
    },
    [userId, mutateAsync],
  );

  return {
    day,
    data: query.data ?? null,
    loading: query.isPending && !!userId,
    // Offline with a saved copy is not an error: the screen shows the offline banner instead.
    error: actionError ?? (!online && query.data ? null : errorText(query.error)),
    userId,
    bump,
    reload,
    clearError: () => setActionError(null),
  };
}
