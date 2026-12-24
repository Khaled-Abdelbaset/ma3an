import { useLocalSearchParams } from 'expo-router';

import { PhotosScreen } from '@/features/room/media/components/photos-screen';

/** MA3-322: the chat's photos. Behind the date lock like every `room*` route. */
export default function RoomPhotosRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PhotosScreen spaceId={id} />;
}
