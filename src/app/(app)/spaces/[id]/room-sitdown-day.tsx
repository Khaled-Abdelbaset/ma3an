import { useLocalSearchParams } from 'expo-router';

import { SitDayScreen } from '@/features/sitdown/components/day-screen';

export default function RoomSitDownDayRoute() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  return (
    <SitDayScreen
      spaceId={id}
      day={/^\d{4}-\d{2}-\d{2}$/.test(day ?? '') ? day : undefined}
      all={day === 'all'}
    />
  );
}
