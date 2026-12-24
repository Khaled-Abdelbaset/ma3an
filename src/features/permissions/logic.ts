import type { ConsentFlag, Consents } from '@/features/privacy/consents';
import type { PermissionState } from '@/features/reminders/notifications';

/**
 * What the app asks to turn on, in this order. Only consents with a working feature behind them:
 * `presence_visible` and `photo_sharing` join when online/typing and photo sending exist. A new
 * entry here is asked once after the update, because its id is not yet on the phone's asked list.
 */
export const SETUP_ITEMS = [
  'notifications',
  'read_receipts',
  'mood_sharing',
  'push_previews',
] as const satisfies readonly ('notifications' | ConsentFlag)[];

export type SetupItem = (typeof SETUP_ITEMS)[number];

/** The items still off, on this phone (notifications) or on my account (consents). */
export function offItems(permission: PermissionState, consents: Consents): SetupItem[] {
  return SETUP_ITEMS.filter((item) =>
    item === 'notifications'
      ? permission === 'undetermined' || permission === 'denied'
      : !consents[item],
  );
}

export function itemsToAsk(off: readonly SetupItem[], asked: readonly string[]): SetupItem[] {
  return off.filter((item) => !asked.includes(item));
}

export function parseAsked(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function withAsked(asked: readonly string[], item: SetupItem): string[] {
  return asked.includes(item) ? [...asked] : [...asked, item];
}
