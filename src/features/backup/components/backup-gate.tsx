import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';

import { scheduleBackupTask } from '../background';
import { runIfDue } from '../service';
import { loadSettings } from '../settings';

/** Keeps the schedule registered, and runs an overdue backup when the app is opened. */
export function BackupGate() {
  const userId = useSession().session?.user.id;

  useEffect(() => {
    if (!userId) return;
    const check = async () => {
      const { email, frequency } = await loadSettings(userId);
      await scheduleBackupTask(!!email && frequency !== 'off');
      await runIfDue(userId);
    };
    const quietly = () => void check().catch(() => undefined);
    // Not at once: the screens load first.
    const soon = setTimeout(quietly, 10_000);
    const foreground = AppState.addEventListener('change', (status) => {
      if (status === 'active') quietly();
    });
    return () => {
      clearTimeout(soon);
      foreground.remove();
    };
  }, [userId]);

  return null;
}
