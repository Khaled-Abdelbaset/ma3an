import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { requestReminderSync } from '@/features/reminders/sync';
import { t } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';

import { loadPreferences, loadQuietHours, savePreference, saveQuietHours } from './api';
import type { CategoryId, PrefRow, QuietHours } from './channels';
import { DEFAULT_QUIET, deviceTimeZone, withPreference } from './logic';

type Settings = { prefs: PrefRow[]; quiet: QuietHours };

/**
 * My notification switches and quiet hours (MA3-38), one shared entry kept in memory (not on
 * disk): the screens open with the last answer and check it again. A change shows at once and
 * is saved in the background; if saving fails the entry is reloaded from the server (the tap
 * rule of CLAUDE.md) and a message shows. Switching "reminders" also re-plans this phone's
 * reminders.
 */
export function useNotificationSettings() {
  const { session } = useSession();
  const myId = session?.user.id;
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const key = queryKeys.settings(myId ?? '');

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Settings> => {
      const [rows, hours] = await Promise.all([loadPreferences(), loadQuietHours()]);
      if (rows.error !== null || hours.error !== null) throw new Error(t('notif.loadFailed'));
      return {
        prefs: rows.data,
        quiet: hours.data
          ? { ...hours.data, timezone: deviceTimeZone() }
          : { ...DEFAULT_QUIET, timezone: deviceTimeZone() },
      };
    },
    enabled: !!myId,
    ...cacheOptions('settings'),
  });
  const { refetch } = query;
  const prefs = query.data?.prefs ?? NO_PREFS;
  const quiet = useMemo(
    () => query.data?.quiet ?? { ...DEFAULT_QUIET, timezone: deviceTimeZone() },
    [query.data],
  );

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  /** `enabled` null returns the scope to the broader setting. */
  const setCategory = useCallback(
    async (category: CategoryId, spaceId: string | null, enabled: boolean | null) => {
      if (!myId) return;
      queryClient.setQueryData<Settings>(key, (old) =>
        old ? { ...old, prefs: withPreference(old.prefs, category, spaceId, enabled) } : old,
      );
      const result = await savePreference(myId, category, spaceId, enabled);
      if (result.error !== null) {
        setActionError(t('notif.saveFailed'));
        await reload();
        return;
      }
      setActionError(null);
      if (category === 'reminders') requestReminderSync();
    },
    [myId, queryClient, key, reload],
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
      queryClient.setQueryData<Settings>(key, (old) => (old ? { ...old, quiet: next } : old));
      const result = await saveQuietHours(myId, next);
      if (result.error !== null) {
        setActionError(t('notif.saveFailed'));
        await reload();
      } else {
        setActionError(null);
      }
    },
    [myId, quiet, queryClient, key, reload],
  );

  return {
    prefs,
    quiet,
    loaded: !query.isPending,
    error: actionError ?? (query.error ? query.error.message : null),
    reload,
    setCategory,
    resetSpace,
    changeQuiet,
  };
}

const NO_PREFS: PrefRow[] = [];
