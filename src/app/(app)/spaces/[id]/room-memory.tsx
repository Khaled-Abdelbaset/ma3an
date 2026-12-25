import { useLocalSearchParams } from 'expo-router';

import { MemoryScreen } from '@/features/memories/flows/components/memory-screen';

/** One memory or letter (`?memoryId=`). Behind the date lock. */
export default function RoomMemoryRoute() {
  const { id, memoryId } = useLocalSearchParams<{ id: string; memoryId?: string }>();
  return <MemoryScreen spaceId={id} memoryId={memoryId} />;
}
