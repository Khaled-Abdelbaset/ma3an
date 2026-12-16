import { useCallback, useEffect, useRef, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { requestReminderSync } from '@/features/reminders/sync';
import { t } from '@/i18n';

import { loadPreferences, loadQuietHours, savePreference, saveQuietHours } from './api';
import type { CategoryId, PrefRow, QuietHours } from './channels';
import { DEFAULT_QUIET, deviceTimeZone, withPreference } from './logic';

/**
 * My notification switches and quiet hours (MA3-38). A change shows at once and is saved in the
 * background; if saving fails the screen reloads from the server (the tap rule of CLAUDE.md) and
 * shows a message. Switching "reminders" also re-plans this phone's reminders.
 */
export function useNotificationSettings() {
  const { session } = useSession();
  const myId = session?.user.id;
  const [prefs, setPrefs] = useState<PrefRow[]>([]);
  const [quiet, setQuiet] = useState<QuietHours>({ ...DEFAULT_QUIET, timezone: deviceTimeZone() });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    if (!myId) return;
    const [rows, hours] = await Promise.all([loadPreferences(), loadQuietHours()]);
    if (!alive.current) return;
    if (rows.error !== null || hours.error !== null) {
      setError(t('notif.loadFailed'));
    } else {
      setPrefs(rows.data);
      if (hours.data) setQuiet({ ...hours.data, timezone: deviceTimeZone() });
      setError(null);
    }
    setLoaded(true);
  }, [myId]);

  useEffect(() => {
    alive.current = true;
    const first = setTimeout(reload, 0);
    return () => {
      alive.current = false;
      clearTimeout(first);
    };
  }, [reload]);

  /** `enabled` null returns the scope to the broader setting. */
  const setCategory = useCallback(
    async (category: CategoryId, spaceId: string | null, enabled: boolean | null) => {
      if (!myId) return;
      setPrefs((rows) => withPreference(rows, category, spaceId, enabled));
      const result = await savePreference(myId, category, spaceId, enabled);
      if (result.error !== null) {
        setError(t('notif.saveFailed'));
        await reload();
        return;
      }
      setError(null);
      if (category === 'reminders') requestReminderSync();
    },
    [myId, reload],
  );

  /** Clears every switch of one space so it follows the general setting again. */
  const resetSpace = useCallback(
    async (spaceId: string, categories: readonly CategoryId[]) => {
      for (const category of categories) await setCategory(category, spaceId, null);
    },
    [setCategory],
  );

  const changeQuiet = useCallback(
    async (patch: Partial<Pick<QuietHours, 'enabled' | 'start_minute' | 'end_minute'>>) => {
      if (!myId) return;
      // The zone is re-read every time, so a trip to another country fixes itself.
      const next = { ...quiet, ...patch, timezone: deviceTimeZone() };
      setQuiet(next);
      const result = await saveQuietHours(myId, next);
      if (result.error !== null) {
        setError(t('notif.saveFailed'));
        await reload();
      } else {
        setError(null);
      }
    },
    [myId, quiet, reload],
  );

  return { prefs, quiet, loaded, error, reload, setCategory, resetSpace, changeQuiet };
}
