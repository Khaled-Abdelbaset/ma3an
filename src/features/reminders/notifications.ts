/* eslint-disable @typescript-eslint/no-require-imports -- optional native module, see below */
import { Linking, Platform } from 'react-native';

import { isForOpenRoom } from '@/features/room/active-room';
import { t, type MessageKey } from '@/i18n';
import { planChannelSetup, type PlannedChannel } from '@/features/notifications/android';
import {
  channelFor,
  soundChannelId,
  type ChannelImportance,
} from '@/features/notifications/channels';
import { loadSounds } from '@/features/notifications/sound-store';
import { effectiveSound, soundTags } from '@/features/notifications/sounds';

import type { DateReminder } from '@/features/dates/reminders';
import type { SitReminder } from '@/features/sitdown/reminders';
import type { YearReminder } from '@/features/yearend/reminders';

import { NotificationSound } from '../../../modules/notification-sound';

import type { PlannedReminder } from './plan';

/**
 * Thin wrapper over `expo-notifications`. The module is native, so a development build made
 * before it was added does not have it: it is loaded lazily and optionally, every call is
 * guarded, and the app simply has no reminders there instead of crashing.
 */
type Notifications = typeof import('expo-notifications');

export const REMINDER_CHANNEL_ID = channelFor('reminders').androidId;
/** The special dates belong to the Room, so their reminders ring with its sound (V6-12). */
export const DATE_CHANNEL_ID = 'date_reminders_v1';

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
    await setupChannels();
  } catch {
    // Not fatal: reminders still schedule on the default channel.
  }
}

let channelWork: Promise<unknown> = Promise.resolve();

/**
 * Makes the phone's channels match the registry and the chosen sounds, one run at a time.
 * `removeOld: false` keeps the channels of the previous sounds. False when it failed.
 */
export function setupChannels(options: { removeOld?: boolean } = {}): Promise<boolean> {
  const run = channelWork.then(async () => {
    const N = loadNotifications();
    if (!N || Platform.OS !== 'android') return true;
    try {
      const sounds = await loadSounds();
      const existing = (await N.getNotificationChannelsAsync()).map((channel) => channel.id);
      const { create, remove } = planChannelSetup(existing, soundTags(sounds));
      // Created before the old ones are deleted, so their settings can be copied.
      for (const channel of create) await createChannel(N, channel, sounds);
      if (options.removeOld !== false) {
        for (const id of remove) await N.deleteNotificationChannelAsync(id);
      }
      return true;
    } catch {
      return false;
    }
  });
  channelWork = run;
  return run;
}

/**
 * The registry (MA3-168) lists every channel; names are shown in the phone's settings, so they
 * follow the app language.
 */
async function createChannel(
  N: Notifications,
  channel: PlannedChannel,
  sounds: Awaited<ReturnType<typeof loadSounds>>,
): Promise<void> {
  const name = t(`notifChannels.${channel.nameKey ?? channel.category}` as MessageKey);
  // A chosen sound is one of the phone's own, which only our native module can set (V6-12).
  if (channel.id !== channel.androidId && NotificationSound) {
    const sound = effectiveSound(sounds, channel.scope);
    await NotificationSound.createChannel({
      id: channel.id,
      name,
      importance: channel.importance,
      vibration: channel.vibration,
      soundUri: sound.kind === 'sound' ? sound.uri : null,
      copyFrom: channel.copyFrom,
    });
    return;
  }
  const importance: Record<ChannelImportance, number> = {
    high: N.AndroidImportance.HIGH,
    default: N.AndroidImportance.DEFAULT,
    low: N.AndroidImportance.LOW,
  };
  await N.setNotificationChannelAsync(channel.id, {
    name,
    importance: importance[channel.importance],
    vibrationPattern: channel.vibration,
  });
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
  channelId: string,
) {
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
  plan: (PlannedReminder | DateReminder | SitReminder | YearReminder)[],
): Promise<void> {
  const N = loadNotifications();
  if (!N) return;
  const tags = soundTags(await loadSounds());
  await N.cancelAllScheduledNotificationsAsync();
  for (const item of plan) {
    const channel = 'data' in item ? DATE_CHANNEL_ID : REMINDER_CHANNEL_ID;
    await N.scheduleNotificationAsync({
      identifier: item.identifier,
      content: {
        title: item.title,
        body: item.body,
        data: 'data' in item ? item.data : { spaceId: item.spaceId, habitId: item.habitId },
      },
      trigger: toTrigger(N, item.trigger, soundChannelId(channel, tags)),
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
