import { useLocalSearchParams } from 'expo-router';

import { TimelineScreen } from '@/features/memories/flows/components/timeline-screen';

/** Memories by month and year, and On this day. Behind the date lock. */
export default function RoomTimelineRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TimelineScreen spaceId={id} />;
}
