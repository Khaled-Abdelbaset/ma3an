import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { toLocalDateString } from '@/lib/date';

import { bumpCheckin, loadToday, subscribeToToday } from './api';
import { applyDelta, removeCheckin, upsertCheckin } from './logic';
import type { HabitRow, TodayData } from './types';

/**
 * The Today screen's data for one space: loaded on mount, patched live from Realtime, and
 * updated optimistically on taps. If a tap fails, everything is reloaded from the server and
 * `error` holds an Arabic message.
 */
export function useToday(spaceId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const [day, setDay] = useState(() => toLocalDateString());
  const [data, setData] = useState<TodayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Taps not yet answered, per habit: while any is pending, server echoes would flicker the UI.
  const pending = useRef(new Map<string, number>());
  const habitIds = useRef(new Set<string>());
  const dayRef = useRef(day);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    const result = await loadToday(spaceId, dayRef.current);
    if (result.error === null) {
      habitIds.current = new Set(result.data.habits.map((h) => h.id));
      setData(result.data);
    } else {
      setError(result.error);
    }
    setLoading(false);
    return result.error === null;
  }, [spaceId]);

  useEffect(() => {
    dayRef.current = day;
  }, [day]);

  useEffect(() => {
    const first = setTimeout(reload, 0);
    const unsubscribe = subscribeToToday(spaceId, {
      onCheckin: ({ eventType, row }) => {
        if (!habitIds.current.has(row.habit_id) || row.day !== dayRef.current) return;
        if (row.user_id === userId && (pending.current.get(row.habit_id) ?? 0) > 0) return;
        setData((current) =>
          current
            ? {
                ...current,
                checkins:
                  eventType === 'DELETE'
                    ? removeCheckin(current.checkins, row.habit_id, row.user_id)
                    : upsertCheckin(current.checkins, row),
              }
            : current,
        );
      },
      onStructureChange: () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(reload, 300);
      },
    });
    return () => {
      clearTimeout(first);
      if (timer.current) clearTimeout(timer.current);
      unsubscribe();
    };
  }, [spaceId, userId, reload]);

  // A new local day starts at midnight: switch to it when the app comes back or the clock passes.
  useEffect(() => {
    function refreshDay() {
      const today = toLocalDateString();
      if (today !== dayRef.current) {
        dayRef.current = today;
        setDay(today);
        reload();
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
  }, [reload]);

  const bump = useCallback(
    async (habit: HabitRow, delta: number) => {
      if (!userId) return;
      const tapDay = dayRef.current;
      setError(null);
      setData((current) =>
        current
          ? { ...current, checkins: applyDelta(current.checkins, habit, userId, tapDay, delta) }
          : current,
      );
      pending.current.set(habit.id, (pending.current.get(habit.id) ?? 0) + 1);
      const result = await bumpCheckin(habit.id, tapDay, delta);
      const left = (pending.current.get(habit.id) ?? 1) - 1;
      if (left <= 0) pending.current.delete(habit.id);
      else pending.current.set(habit.id, left);

      if (result.error !== null) {
        await reload();
        setError(result.error);
      } else if (left <= 0 && tapDay === dayRef.current) {
        // The server's row is the truth once my last tap is answered.
        setData((current) =>
          current
            ? { ...current, checkins: upsertCheckin(current.checkins, result.data) }
            : current,
        );
      }
    },
    [userId, reload],
  );

  return { day, data, loading, error, userId, bump, reload, clearError: () => setError(null) };
}
