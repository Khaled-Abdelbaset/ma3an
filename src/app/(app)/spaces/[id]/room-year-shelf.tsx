import { router, useLocalSearchParams } from 'expo-router';

import { ShelfScreen } from '@/features/yearend/report/components/shelf-screen';
import { useShelf } from '@/features/yearend/report/source';

export default function RoomYearShelfRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const years = useShelf(id);
  return (
    <ShelfScreen
      years={years}
      onOpen={(year) =>
        router.push({ pathname: '/spaces/[id]/room-year-report', params: { id, year } })
      }
    />
  );
}
