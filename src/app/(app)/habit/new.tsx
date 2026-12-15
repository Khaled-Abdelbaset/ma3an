import { useLocalSearchParams, useRouter } from 'expo-router';

import { HabitForm } from '@/features/habits/components/habit-form';

/** F9. Open with `router.push({ pathname: '/habit/new', params: { spaceId, sectionId? } })`. */
export default function NewHabitScreen() {
  const router = useRouter();
  const { spaceId, sectionId } = useLocalSearchParams<{ spaceId: string; sectionId?: string }>();
  return (
    <HabitForm
      spaceId={spaceId}
      sectionId={sectionId}
      onDone={() => router.back()}
      onBack={() => router.back()}
    />
  );
}
