import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { loadNotifications } from '@/features/reminders/notifications';
import { onSyncOutcome } from '@/features/reminders/sync';

import { registerPushToken } from '../register';
import { notificationParams, notificationPath, spaceIdFromNotificationData } from '../routing';

/**
 * F20 on the phone: registers the push token once notifications are allowed, and opens the space's
 * Today screen when a notification (push or reminder) is tapped, including a tap that started the
 * app. Renders nothing.
 */
export function PushGate() {
  const { session } = useSession();
  const userId = session?.user.id;
  const router = useRouter();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    return onSyncOutcome((outcome) => {
      if (outcome.permission === 'granted') registerPushToken();
    });
  }, [userId]);

  useEffect(() => {
    const N = loadNotifications();
    if (!N || !userId) return;

    function open(response: import('expo-notifications').NotificationResponse | null) {
      if (!response) return;
      const id = response.notification.request.identifier;
      if (handled.current === id) return;
      const spaceId = spaceIdFromNotificationData(response.notification.request.content.data);
      if (!spaceId) return;
      handled.current = id;
      const data = response.notification.request.content.data;
      const target = {
        pathname: notificationPath(data),
        params: notificationParams(data, spaceId),
      };
      // A secret comes up over the Room home that is already on screen, not on a second one.
      if ('secret' in target.params) router.navigate(target);
      else router.push(target);
    }

    try {
      const subscription = N.addNotificationResponseReceivedListener(open);
      // A tap that launched the app from closed.
      Promise.resolve(N.getLastNotificationResponse()).then(open);
      return () => subscription.remove();
    } catch {
      return undefined;
    }
  }, [userId, router]);

  return null;
}
