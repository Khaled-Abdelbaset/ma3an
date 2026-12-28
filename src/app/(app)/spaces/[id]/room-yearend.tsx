import { useLocalSearchParams } from 'expo-router';

import { YearHubScreen } from '@/features/yearend/components/hub-screen';

export default function YearHubRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <YearHubScreen spaceId={id} />;
}
