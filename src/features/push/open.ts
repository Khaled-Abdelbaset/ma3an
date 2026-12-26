import type { ImperativeRouter } from 'expo-router';

import { askRoomToCatchUp } from '@/features/room/room-asked';

import { notificationParams, notificationPath, spaceIdFromNotificationData } from './routing';

/**
 * Opens what a tapped notification is about. `dangerouslySingular`: a screen of that space that
 * is already in the stack is brought to the top and given the new params, never opened a second
 * time (V6-5). The same screen of another space is a different screen. False for a payload that
 * names no space.
 */
export function openNotification(router: Pick<ImperativeRouter, 'push'>, data: unknown): boolean {
  const spaceId = spaceIdFromNotificationData(data);
  if (!spaceId) return false;
  const pathname = notificationPath(data);
  router.push(
    { pathname, params: notificationParams(data, spaceId) },
    { dangerouslySingular: true },
  );
  noticeNotification(data);
  return true;
}

/** A notification of the Room, tapped or just arrived: the screens fetch what it is about. */
export function noticeNotification(data: unknown): void {
  if (spaceIdFromNotificationData(data) && notificationPath(data) !== '/spaces/[id]') {
    askRoomToCatchUp();
  }
}
