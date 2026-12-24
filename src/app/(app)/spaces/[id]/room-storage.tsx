import { useLocalSearchParams } from 'expo-router';

import { StorageScreen } from '@/features/room/media/components/storage-screen';

/** MA3-11 (X8): the Room's storage. The date lock covers it like every Room route. */
export default function RoomStorageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StorageScreen spaceId={id} />;
}
