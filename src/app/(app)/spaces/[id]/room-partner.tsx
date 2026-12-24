import { useLocalSearchParams } from 'expo-router';

import { PartnerScreen } from '@/features/room/partner/partner-screen';

/** MA3-322: my partner's page. Behind the date lock like every `room*` route. */
export default function RoomPartnerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PartnerScreen spaceId={id} />;
}
