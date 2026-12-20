import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { toLocalDateString } from '@/lib/date';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { bumpCheckin, loadToday } from './api';
import { applyDelta, upsertCheckin } from './logic';
import { tapFinished, tapStarted } from './pending-taps';
import type { HabitRow, TodayData } from './types';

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

  const bump = useCallback(
    async (habit: HabitRow, delta: number) => {
      if (!userId) return;
      const tapDay = dayRef.current;
      const key = queryKeys.today(userId, spaceId, tapDay);
      setActionError(null);
      queryClient.setQueryData<TodayData>(key, (current) =>
        current
          ? { ...current, checkins: applyDelta(current.checkins, habit, userId, tapDay, delta) }
          : current,
      );
      tapStarted(habit.id);
      const result = await bumpCheckin(habit.id, tapDay, delta);
      const left = tapFinished(habit.id);

      if (result.error !== null) {
        await queryClient.invalidateQueries({ queryKey: key });
        setActionError(result.error);
      } else if (left <= 0) {
        // The server's row is the truth once my last tap is answered.
        queryClient.setQueryData<TodayData>(key, (current) =>
          current
            ? { ...current, checkins: upsertCheckin(current.checkins, result.data) }
            : current,
        );
      }
    },
    [userId, spaceId, queryClient],
  );

  return {
    day,
    data: query.data ?? null,
    loading: query.isPending && !!userId,
    error: actionError ?? errorText(query.error),
    userId,
    bump,
    reload,
    clearError: () => setActionError(null),
  };
}
