import { useLocalSearchParams } from 'expo-router';

import { LockSettings } from '@/features/room-lock/components/lock-settings';

/** MA3-322: the Room's date lock settings. Behind the lock itself, like every Room screen. */
export default function DateLockScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LockSettings spaceId={id} />;
}
