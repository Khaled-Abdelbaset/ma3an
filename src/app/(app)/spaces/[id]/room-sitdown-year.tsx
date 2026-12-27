import { useLocalSearchParams } from 'expo-router';

import { SitYearScreen } from '@/features/sitdown/components/year-screen';

export default function RoomSitDownYearRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SitYearScreen spaceId={id} />;
}
