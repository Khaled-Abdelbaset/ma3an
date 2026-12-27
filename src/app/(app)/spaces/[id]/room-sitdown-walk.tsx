import { useLocalSearchParams } from 'expo-router';

import { SitWalkScreen } from '@/features/sitdown/components/walk-screen';

export default function RoomSitDownWalkRoute() {
  const { id, cycleId } = useLocalSearchParams<{ id: string; cycleId?: string }>();
  return <SitWalkScreen spaceId={id} cycleId={cycleId ?? ''} />;
}
