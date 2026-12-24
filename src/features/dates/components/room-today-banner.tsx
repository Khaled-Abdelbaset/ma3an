import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { sortDates } from '../logic';
import { useLocalDay, useSpecialDates } from '../use-dates';
import { DayBanner } from './day-banner';

/** Inside the Room: today's special day, if any. Closing it lasts for this visit. */
export function RoomTodayBanner({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const today = useLocalDay();
  const { data } = useSpecialDates(spaceId);
  const [closed, setClosed] = useState<string | null>(null);
  const view = sortDates(data ?? [], today).find((v) => v.isToday);

  if (!view || closed === today) return null;
  return (
    <DayBanner
      view={view}
      onPress={() => router.push(`/spaces/${spaceId}/room-dates` as Href)}
      onDismiss={() => setClosed(today)}
    />
  );
}
