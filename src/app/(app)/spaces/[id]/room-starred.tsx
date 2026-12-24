import { useLocalSearchParams } from 'expo-router';

import { StarredScreen } from '@/features/room/stars/starred-screen';

/** MA3-322: my starred messages. Behind the date lock like every `room*` route. */
export default function RoomStarredRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StarredScreen spaceId={id} />;
}
