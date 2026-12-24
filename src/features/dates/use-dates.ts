import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { toLocalDateString } from '@/lib/date';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadSpecialDates } from './api';

/** The dates of one Room, in memory only. Pass null while there is no Room. */
export function useSpecialDates(spaceId: string | null) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.roomDates(userId, spaceId ?? ''),
    queryFn: async () => unwrap(await loadSpecialDates(spaceId as string)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
}

/** The phone's local day, moving on at midnight and when the app comes back. */
export function useLocalDay(): string {
  const [day, setDay] = useState(() => toLocalDateString());
  useEffect(() => {
    const refresh = () => setDay(toLocalDateString());
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const interval = setInterval(refresh, 60_000);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, []);
  return day;
}
