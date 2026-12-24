import { useLocalSearchParams, useRouter } from 'expo-router';

import { SoundFlow } from '@/features/room/sounds/components/sound-flow';

/** MA3-11 (R3-6): makes a sound of our own. The date lock covers it like every Room route. */
export default function MakeSoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return <SoundFlow spaceId={id} onClose={() => router.back()} />;
}
