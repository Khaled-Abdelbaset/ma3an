import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useConsents } from '@/features/privacy/use-consents';
import {
  getPermissionState,
  openPhoneSettings,
  requestPermission,
  setupNotifications,
  type PermissionState,
} from '@/features/reminders/notifications';
import { requestReminderSync } from '@/features/reminders/sync';

import { offItems, type SetupItem } from './logic';

/**
 * The live state behind the first-run questions and the settings card. `off` is null until both
 * the phone permission and my consents are really known: a failed load must not look like
 * "everything is off" and ask again for what is already on.
 */
export function useSetupItems() {
  const { consents, ready, error, change } = useConsents();
  const [permission, setPermission] = useState<PermissionState | null>(null);

  const refresh = useCallback(async () => {
    setPermission(await getPermissionState());
  }, []);

  useEffect(() => {
    void getPermissionState().then(setPermission);
    // Coming back from the phone's settings.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  /** Only ever called from a tap. False means it was not saved and can be tried again. */
  const turnOn = useCallback(
    async (item: SetupItem): Promise<boolean> => {
      if (item !== 'notifications') return change(item, true);
      if (permission === 'denied') {
        openPhoneSettings();
        return true;
      }
      // Android 13 shows its dialog only once a channel exists.
      await setupNotifications();
      const granted = await requestPermission();
      await refresh();
      // Schedules reminders and registers this phone for pushes.
      if (granted) requestReminderSync();
      return true;
    },
    [change, permission, refresh],
  );

  return {
    off: ready && permission ? offItems(permission, consents) : null,
    blocked: permission === 'denied',
    error,
    turnOn,
  };
}
