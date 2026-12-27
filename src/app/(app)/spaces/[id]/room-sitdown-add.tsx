import { useLocalSearchParams } from 'expo-router';

import { SitAddScreen } from '@/features/sitdown/components/add-screen';
import { CATEGORIES } from '@/features/sitdown/types';

export default function RoomSitDownAddRoute() {
  const { id, day, itemId, category } = useLocalSearchParams<{
    id: string;
    day?: string;
    itemId?: string;
    category?: string;
  }>();
  return (
    <SitAddScreen
      spaceId={id}
      day={/^\d{4}-\d{2}-\d{2}$/.test(day ?? '') ? day : undefined}
      itemId={itemId}
      category={CATEGORIES.find((value) => value === category)}
    />
  );
}
