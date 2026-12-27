import { useLocalSearchParams } from 'expo-router';

import { SitScreen } from '@/features/sitdown/components/sit-screen';

/** MA3-322: the monthly sit-down. Behind the date lock like every `room*` route. */
export default function RoomSitDownRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SitScreen spaceId={id} />;
}
