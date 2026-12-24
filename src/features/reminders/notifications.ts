/* eslint-disable @typescript-eslint/no-require-imports -- optional native module, see below */
import { Linking, Platform } from 'react-native';

import { isForOpenRoom } from '@/features/room/active-room';
import { t, type MessageKey } from '@/i18n';
import { planChannelSetup } from '@/features/notifications/android';
import { channelFor, type ChannelImportance } from '@/features/notifications/channels';

import type { DateReminder } from '@/features/dates/reminders';

import type { PlannedReminder } from './plan';

/**
 * Thin wrapper over `expo-notifications`. The module is native, so a development build made
 * before it was added does not have it: it is loaded lazily and optionally, every call is
 * guarded, and the app simply has no reminders there instead of crashing.
 */
type Notifications = typeof import('expo-notifications');

export const REMINDER_CHANNEL_ID = channelFor('reminders').androidId;

let cached: Notifications | null | undefined;

export function loadNotifications(): Notifications | null {
  if (cached !== undefined) return cached;
  try {
    // Metro treats a require inside try/catch as optional, so a missing package is not a build error.
    cached = require('expo-notifications') as Notifications;
  } catch {
    cached = null;
  }
  return cached;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

let handlerReady = false;

/** Shows notifications as banners while the app is open, and creates the Android channel. */
export async function setupNotifications(): Promise<void> {
  const N = loadNotifications();
  if (!N || Platform.OS !== 'android') return;
  try {
    if (!handlerReady) {
      N.setNotificationHandler({
        handleNotification: async (notification) => {
          // The chat that is open already shows the message: no banner, sound or list entry.
          const show = !isForOpenRoom(notification.request.content.data);
          return {
            shouldShowBanner: show,
            shouldShowList: show,
            shouldPlaySound: show,
            shouldSetBadge: false,
          };
        },
      });
      handlerReady = true;
    }
    // The registry (MA3-168) lists every channel; names are shown in the phone's settings, so
    // they follow the app language. Channels from older builds are deleted.
    const importance: Record<ChannelImportance, number> = {
      high: N.AndroidImportance.HIGH,
      default: N.AndroidImportance.DEFAULT,
      low: N.AndroidImportance.LOW,
    };
    const existing = (await N.getNotificationChannelsAsync()).map((channel) => channel.id);
    const { create, remove } = planChannelSetup(existing);
    for (const id of remove) await N.deleteNotificationChannelAsync(id);
    for (const channel of create) {
      await N.setNotificationChannelAsync(channel.androidId, {
        name: t(`notifChannels.${channel.nameKey ?? channel.category}` as MessageKey),
        importance: importance[channel.importance],
        vibrationPattern: channel.vibration,
      });
    }
  } catch {
    // Not fatal: reminders still schedule on the default channel.
  }
}

export async function getPermissionState(): Promise<PermissionState> {
  const N = loadNotifications();
  if (!N) return 'unavailable';
  try {
    const { status, canAskAgain } = await N.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    return status === 'undetermined' || canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/** Shows the system permission dialog. Resolves to whether notifications are now allowed. */
export async function requestPermission(): Promise<boolean> {
  const N = loadNotifications();
  if (!N) return false;
  try {
    const { status } = await N.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export function openPhoneSettings(): void {
  Linking.openSettings().catch(() => undefined);
}

/**
 * Makes the phone's scheduled reminders equal to `plan`. This app schedules nothing else
 * locally, so everything is cancelled first; that also removes reminders of habits that were
 * deleted, changed or left behind.
 */
function toTrigger(
  N: NonNullable<ReturnType<typeof loadNotifications>>,
  trigger: PlannedReminder['trigger'],
) {
  const channelId = REMINDER_CHANNEL_ID;
  if (trigger.type === 'daily') {
    return {
      type: N.SchedulableTriggerInputTypes.DAILY,
      hour: trigger.hour,
      minute: trigger.minute,
      channelId,
    } as const;
  }
  if (trigger.type === 'weekly') {
    return {
      type: N.SchedulableTriggerInputTypes.WEEKLY,
      weekday: trigger.weekday,
      hour: trigger.hour,
      minute: trigger.minute,
      channelId,
    } as const;
  }
  return { type: N.SchedulableTriggerInputTypes.DATE, date: trigger.at, channelId } as const;
}

export async function replaceScheduledReminders(
  plan: (PlannedReminder | DateReminder)[],
): Promise<void> {
  const N = loadNotifications();
  if (!N) return;
  await N.cancelAllScheduledNotificationsAsync();
  for (const item of plan) {
    await N.scheduleNotificationAsync({
      identifier: item.identifier,
      content: {
        title: item.title,
        body: item.body,
        data: 'data' in item ? item.data : { spaceId: item.spaceId, habitId: item.habitId },
      },
      trigger: toTrigger(N, item.trigger),
    });
  }
}

export async function cancelAllReminders(): Promise<void> {
  const N = loadNotifications();
  if (!N) return;
  try {
    await N.cancelAllScheduledNotificationsAsync();
  } catch {
    // Nothing to cancel is fine.
  }
}
