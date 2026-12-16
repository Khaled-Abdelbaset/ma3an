import { useEffect, useMemo, useState } from 'react';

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
  type FinishRow,
} from './together';
import type { TodayData } from './types';

/**
 * Done together and the streak for the Today header, derived from every member's own rows.
 * Past days are fetched once (bounded window); today comes from the live data, so a tap or a
 * Realtime event moves the header at once.
 */
export function useStreak(data: TodayData | null, day: string) {
  const [history, setHistory] = useState<{ key: string; rows: FinishRow[] } | null>(null);
  const habitKey = data
    ? data.habits
        .map((h) => h.id)
        .sort()
        .join(',')
    : '';
  const historyKey = `${day}|${habitKey}`;

  useEffect(() => {
    if (habitKey === '') return;
    let cancelled = false;
    const from = addDays(day, -(STREAK_WINDOW_DAYS - 1));
    loadFinishHistory(habitKey.split(','), from, day).then((result) => {
      if (!cancelled && result.error === null) setHistory({ key: historyKey, rows: result.data });
    });
    return () => {
      cancelled = true;
    };
  }, [habitKey, day, historyKey]);

  return useMemo(() => {
    if (!data) return null;
    const past = history?.key === historyKey ? history.rows : [];
    const all = [...past, ...data.checkins];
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
      ready: history?.key === historyKey || habitKey === '',
    };
  }, [data, history, historyKey, day, habitKey]);
}
