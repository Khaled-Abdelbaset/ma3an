import { useLocalSearchParams } from 'expo-router';

import { SitLiveScreen } from '@/features/sitdown/components/live-screen';

export default function RoomSitDownLiveRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SitLiveScreen spaceId={id} />;
}
