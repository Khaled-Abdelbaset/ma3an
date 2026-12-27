import { useLocalSearchParams } from 'expo-router';

import { SitSetupScreen } from '@/features/sitdown/components/setup-screen';

export default function RoomSitDownSetupRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SitSetupScreen spaceId={id} />;
}
