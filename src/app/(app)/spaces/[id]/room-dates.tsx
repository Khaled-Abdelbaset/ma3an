import { useLocalSearchParams } from 'expo-router';

import { DatesScreen } from '@/features/dates/components/dates-screen';

/** CP2: the Room's special dates. Behind the date lock like every `room*` route. */
export default function RoomDatesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DatesScreen spaceId={id} />;
}
