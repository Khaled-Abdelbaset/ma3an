import { useLocalSearchParams } from 'expo-router';

import { ForestScreen } from '@/features/memories/forest/components/forest-screen';

/** MA3-322: the Memory Tree. Behind the date lock like every `room*` route. */
export default function RoomMemoriesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ForestScreen spaceId={id} />;
}
