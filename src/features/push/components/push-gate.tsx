import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { loadNotifications } from '@/features/reminders/notifications';
import { onSyncOutcome } from '@/features/reminders/sync';

import { registerPushToken } from '../register';
import { noticeNotification, openNotification } from '../open';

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
      if (openNotification(router, response.notification.request.content.data)) {
        handled.current = id;
      }
    }

    try {
      const subscription = N.addNotificationResponseReceivedListener(open);
      // With the app in front, a push is news even if Realtime missed it (V6-13).
      const received = N.addNotificationReceivedListener((notification) =>
        noticeNotification(notification.request.content.data),
      );
      // A tap that launched the app from closed.
      Promise.resolve(N.getLastNotificationResponse()).then(open);
      return () => {
        subscription.remove();
        received.remove();
      };
    } catch {
      return undefined;
    }
  }, [userId, router]);

  return null;
}
