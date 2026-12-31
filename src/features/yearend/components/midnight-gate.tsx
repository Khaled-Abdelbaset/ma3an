/**
 * The midnight surprise opens by itself the first time the app is opened after midnight, for
 * someone who did not tap its notification. Only on opening: a phone already in use at midnight
 * has the notification, and is not pulled away from what it shows.
 */
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useMyRoom } from '@/features/room/use-my-room';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadYearEnd } from '../api';
import { midnightYear } from '../logic';
import { midnightSeen } from '../midnight-seen';

export function MidnightGate() {
  const router = useRouter();
  const userId = useSession().session?.user.id ?? '';
  const { data: room } = useMyRoom();
  const spaceId = room?.partnerId ? room.id : '';
  /** When the app last came to the front. */
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  /** The opening that was already answered, so one opening never shows it twice. */
  const answered = useRef(0);
  const { data } = useQuery({
    queryKey: queryKeys.yearEnd(userId, spaceId),
    queryFn: async () => unwrap(await loadYearEnd(spaceId)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });

  useEffect(() => {
    let away = false;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') away = true;
      if (state !== 'active' || !away) return;
      away = false;
      setOpenedAt(Date.now());
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!data || !spaceId || answered.current === openedAt) return;
    answered.current = openedAt;
    const year = midnightYear(data.years, openedAt + data.clockOffset);
    if (year === null) return;
    void midnightSeen(spaceId, year).then((seen) => {
      if (seen) return;
      // The same screen as the notification's, so a tap on that never makes a second one.
      router.push(
        {
          pathname: '/spaces/[id]/room-year-midnight',
          params: { id: spaceId, year: String(year) },
        },
        { dangerouslySingular: true },
      );
    });
  }, [data, spaceId, openedAt, router]);

  return null;
}
