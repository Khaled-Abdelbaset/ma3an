import { useLocalSearchParams } from 'expo-router';

import { DateEditor } from '@/features/dates/components/date-editor';

/** CP2: add a special date, or change one (`?dateId=`). */
export default function RoomDateRoute() {
  const { id, dateId } = useLocalSearchParams<{ id: string; dateId?: string }>();
  return <DateEditor spaceId={id} dateId={dateId} />;
}
