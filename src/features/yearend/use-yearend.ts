import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { useLocalDay } from '@/features/dates/use-dates';
import { requestReminderSync } from '@/features/reminders/sync';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadYearEnd, loadYearItems, type Result } from './api';
import { currentYear, nextChange, phaseOf } from './logic';

/** A moment after the server's instant, so it has certainly passed there too. */
const LATE_MS = 1000;

/**
 * The server's time as this phone tells it, moving again at each change of phase and at least
 * every minute, for the countdown.
 */
function useServerNow(offset: number, until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const wait = until === null ? 60_000 : Math.min(60_000, until + LATE_MS - offset - Date.now());
    const timer = setTimeout(() => setNow(Date.now()), Math.max(500, wait));
    return () => clearTimeout(timer);
  }, [now, offset, until]);
  return now + offset - LATE_MS;
}

/**
 * One Room's year-end, in memory only. `year` picks a past one; left out it is the one being
 * added to, else the newest.
 */
export function useYearEnd(spaceId: string, year?: number) {
  const userId = useSession().session?.user.id ?? '';
  const today = useLocalDay();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [until, setUntil] = useState<number | null>(null);

  const base = useQuery({
    queryKey: queryKeys.yearEnd(userId, spaceId),
    queryFn: async () => unwrap(await loadYearEnd(spaceId)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
  const offset = base.data?.clockOffset ?? 0;
  const now = useServerNow(offset, until);
  const years = base.data?.years ?? [];
  const window = (year ? years.find((w) => w.year === year) : currentYear(years, now)) ?? null;
  const phase = phaseOf(window, now);
  const next = nextChange(window, now);
  if (next !== until) setUntil(next);

  const items = useQuery({
    // The phase is in the key: at 11 PM the other's items arrive.
    queryKey: queryKeys.yearItems(userId, spaceId, window?.year ?? 0, phase),
    queryFn: async () => unwrap(await loadYearItems(spaceId, (window as { year: number }).year)),
    enabled: !!userId && !!spaceId && !!window,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    refetchOnMount: 'always',
    // At 11 PM and at midnight the screen keeps what it had while the rest arrives.
    placeholderData: keepPreviousData,
  });

  const { refetch } = base;
  useEffect(() => {
    if (userId && spaceId) void refetch();
    // The phase too: from the reveal the server says who sealed a capsule.
  }, [today, phase, userId, spaceId, refetch]);

  /** Runs one change, then reads again. False when it did not happen. */
  async function run<T>(action: () => Promise<Result<T>>): Promise<boolean> {
    setBusy(true);
    setFailed(null);
    const { error } = await action();
    await client.invalidateQueries({ queryKey: queryKeys.yearEnd(userId, spaceId) });
    setBusy(false);
    setFailed(error);
    if (error === null) requestReminderSync();
    return error === null;
  }

  return {
    window,
    years,
    phase,
    now,
    items: items.data ?? [],
    /** False until both reads have answered: a form must not start empty over what exists. */
    ready: !!base.data && (!window || !!items.data),
    clockOffset: offset,
    busy,
    error: failed ?? base.error?.message ?? items.error?.message ?? null,
    run,
    reload: () => {
      setFailed(null);
      void refetch();
      void items.refetch();
    },
  };
}
