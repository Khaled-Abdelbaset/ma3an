import { useLocalSearchParams } from 'expo-router';

import { TreeScreen } from '@/features/memories/tree/components/tree-screen';

/** MA3-322: the Memory Tree. Behind the date lock like every `room*` route. */
export default function RoomMemoriesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TreeScreen spaceId={id} />;
}
