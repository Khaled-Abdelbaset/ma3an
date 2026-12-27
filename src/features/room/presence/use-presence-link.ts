import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useConsents } from '@/features/privacy/use-consents';
import { useMyRoom } from '@/features/room/use-my-room';

import { connectPresence } from './live';

/**
 * Mounted once for the signed-in app: in the Room's presence channel while the app is in front.
 * My own presence is shared only while "Show when you are online or typing" is on, which it is
 * not until I switch it on.
 */
export function usePresenceLink() {
  const userId = useSession().session?.user.id;
  const { data: room } = useMyRoom();
  const share = useConsents().consents.presence_visible;
  const [front, setFront] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setFront(next === 'active'));
    return () => sub.remove();
  }, []);
  const spaceId = room?.id;
  const partnerId = room?.partnerId;
  useEffect(() => {
    if (!front || !userId || !spaceId || !partnerId) return;
    return connectPresence(spaceId, userId, partnerId, share);
  }, [front, userId, spaceId, partnerId, share]);
}
