import { useLocalSearchParams } from 'expo-router';

import { RoomSettings } from '@/features/room/components/room-settings';

/** MA3-322: the Room settings: the date lock, the partner's nickname and leaving. */
export default function RoomSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoomSettings spaceId={id} />;
}
