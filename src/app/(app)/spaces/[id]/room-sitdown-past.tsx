import { useLocalSearchParams } from 'expo-router';

import { SitPastScreen } from '@/features/sitdown/components/past-screen';

export default function RoomSitDownPastRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SitPastScreen spaceId={id} />;
}
