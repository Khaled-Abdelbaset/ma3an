import { useLocalSearchParams } from 'expo-router';

import { YearPhotosScreen } from '@/features/yearend/components/photos-screen';

export default function YearPhotosRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <YearPhotosScreen spaceId={id} />;
}
