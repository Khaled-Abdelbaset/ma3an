import { useLocalSearchParams } from 'expo-router';

import { MemoryAddScreen } from '@/features/memories/flows/components/add-screen';

/** Add a memory or letter (`?kind=letter`), or change one (`?memoryId=`). Behind the date lock. */
export default function RoomMemoriesAddRoute() {
  const { id, memoryId, kind } = useLocalSearchParams<{
    id: string;
    memoryId?: string;
    kind?: string;
  }>();
  return <MemoryAddScreen spaceId={id} memoryId={memoryId} kind={kind} />;
}
