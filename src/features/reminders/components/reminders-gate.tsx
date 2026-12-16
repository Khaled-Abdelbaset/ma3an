import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Dialog } from '@/components/ui';
import { useSession } from '@/features/auth/session-provider';
import { subscribeToSpaceChanges } from '@/features/spaces/api';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n/use-translation';

import { requestPermission } from '../notifications';
import { onSyncRequested, syncReminders } from '../sync';

const ASKED_KEY = 'ma3an.reminders.asked';

/**
 * Keeps this phone's reminders in step with the habits (F19). It re-syncs when the app opens,
 * comes back to the foreground, or a habit, member or check-in changes (Realtime), and shows the
 * friendly explanation before the system permission dialog, once. Renders nothing otherwise.
 */
export function RemindersGate() {
  const { session } = useSession();
  const userId = session?.user.id;
  const { t } = useTranslation();
  // Loads the saved 12h/24h choice once, so times follow it everywhere.
  useTimeFormat();
  const [asking, setAsking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const run = useCallback(
    async (askAgain = false) => {
      if (!userId) return;
      if (askAgain) await AsyncStorage.removeItem(ASKED_KEY);
      const outcome = await syncReminders(userId);
      // Asked once for everything notifications do here: reminders and new-habit alerts.
      if (!outcome || outcome.permission !== 'undetermined') return;
      if (!(await AsyncStorage.getItem(ASKED_KEY))) setAsking(true);
    },
    [userId],
  );

  useEffect(() => {
    if (!userId) return;
    const debounced = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => run(), 1000);
    };
    const first = setTimeout(() => run(), 0);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') debounced();
    });
    const unsubscribeChanges = subscribeToSpaceChanges(debounced);
    const unsubscribeRequests = onSyncRequested(({ askAgain }) => run(askAgain));
    return () => {
      clearTimeout(first);
      if (timer.current) clearTimeout(timer.current);
      appState.remove();
      unsubscribeChanges();
      unsubscribeRequests();
    };
  }, [userId, run]);

  async function answer(allow: boolean) {
    setAsking(false);
    await AsyncStorage.setItem(ASKED_KEY, '1');
    if (allow && (await requestPermission())) await run();
  }

  return (
    <Dialog
      visible={asking}
      title={t('reminders.permissionTitle')}
      message={t('reminders.permissionMessage')}
      onDismiss={() => answer(false)}
      actions={[
        { label: t('reminders.permissionAllow'), onPress: () => answer(true) },
        { label: t('reminders.permissionLater'), variant: 'ghost', onPress: () => answer(false) },
      ]}
    />
  );
}
