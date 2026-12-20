import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadFinishHistory } from './api';
import {
  STREAK_WINDOW_DAYS,
  addDays,
  computeStreak,
  habitTogetherState,
  isAllDone,
  lastDays,
  summarizeDay,
  type DaySummary,
} from './together';
import type { TodayData } from './types';

/**
 * Done together and the streak for the Today header, derived from every member's own rows.
 * Past days are fetched once (bounded window); today comes from the live data, so a tap or a
 * Realtime event moves the header at once.
 */
export function useStreak(data: TodayData | null, day: string, spaceId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const habitKey = data
    ? data.habits
        .map((h) => h.id)
        .sort()
        .join(',')
    : '';
  const query = useQuery({
    queryKey: queryKeys.history(userId ?? '', spaceId, day, habitKey),
    queryFn: async () =>
      unwrap(
        await loadFinishHistory(habitKey.split(','), addDays(day, -(STREAK_WINDOW_DAYS - 1)), day),
      ),
    enabled: !!userId && habitKey !== '',
    ...cacheOptions('history'),
  });
  // While a new habit set loads, the previous rows stay (a streak must not collapse and come
  // back), so `ready` is false only before the very first answer.
  const past = query.data;
  const ready = habitKey === '' || !query.isPending;

  return useMemo(() => {
    if (!data) return null;
    const rows = past ?? [];
    const all = [...rows, ...data.checkins];
    const days = lastDays(day, STREAK_WINDOW_DAYS);
    const summaries: DaySummary[] = days.map((d) =>
      summarizeDay(d, data.habits, data.members, all),
    );
    const today = summaries[summaries.length - 1];
    const { streak, capped } = computeStreak(summaries);
    const together = new Set<string>();
    const waiting = new Set<string>();
    for (const h of data.habits) {
      const state = habitTogetherState(h, day, data.members, data.checkins);
      if (state === 'together') together.add(h.id);
      else if (state === 'waiting') waiting.add(h.id);
    }
    return {
      streak,
      capped,
      today,
      week: summaries.slice(-7).map((s) => ({
        day: s.day,
        allDone: isAllDone(s),
        // Today is not over, so an unfinished today is neutral, not missed.
        counted: s.day === day && !isAllDone(s) ? 0 : s.counted,
        done: s.done,
      })),
      together,
      waiting,
      /** Every finished check-in of the window (past days and today), for the missed-days sheet. */
      finishes: all,
      ready,
    };
  }, [data, past, ready, day]);
}
