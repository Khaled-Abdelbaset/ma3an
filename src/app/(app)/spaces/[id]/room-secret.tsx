import { useLocalSearchParams, useRouter } from 'expo-router';

import { useCoupleRoom } from '@/features/room/use-couple-room';
import { SecretFlow } from '@/features/secret/components/secret-flow';

/** MA3-11 (SM1): write a secret, one question at a time. */
export default function WriteSecretScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { partnerName } = useCoupleRoom(id);
  return <SecretFlow spaceId={id} partnerName={partnerName} onClose={() => router.back()} />;
}
