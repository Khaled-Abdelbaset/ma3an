import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { t } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { connectDrive, disconnectDrive, loadConnection, type Connection } from './api';
import { scheduleBackupTask } from './background';
import { network } from './device';
import { errorCode } from './errors';
import { errorMessageKey } from './messages';
import { cancelRun, getRun, subscribeRuns } from './run';
import { isOverdue } from './schedule';
import {
  backupInfo,
  changeBackupPassword,
  deleteBackup,
  setBackupPassword,
  startBackup,
  startRestore,
  type BackupInfo,
} from './service';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type BackupSettings } from './settings';

type State = {
  connection: Connection;
  settings: BackupSettings;
  info: BackupInfo | null;
  /** When the screen loaded, to judge how old the last backup is. */
  loadedAt: number;
};

/** Everything the Backup screen shows and does. */
export function useBackup() {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const key = queryKeys.backup(userId);

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<State> => {
      const connection = unwrap(await loadConnection(userId));
      const info = connection.state === 'connected' ? await backupInfo(userId) : null;
      return { connection, settings: await loadSettings(userId), info, loadedAt: Date.now() };
    },
    enabled: !!userId,
    ...cacheOptions('backup'),
  });
  const { refetch } = query;
  const connected = query.data?.connection.state === 'connected';
  const settings = query.data?.settings ?? DEFAULT_SETTINGS;

  const run = useSyncExternalStore(subscribeRuns, () => getRun(userId));
  const ended = run.state === 'done' ? run.job : null;
  useEffect(() => {
    // A backup changes the date and size; a restore changes what the whole app shows.
    if (ended === 'backup') void refetch();
    else if (ended === 'restore') void queryClient.invalidateQueries();
  }, [ended, refetch, queryClient]);

  const scheduled = connected && settings.frequency !== 'off';
  useEffect(() => {
    if (query.data) void scheduleBackupTask(scheduled).catch(() => undefined);
  }, [query.data, scheduled]);

  /** One action at a time; its failure is shown, and the screen reloads what is true now. */
  async function act(work: () => Promise<string | null | void>) {
    if (busy || !userId) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      setActionError((await work()) ?? null);
    } catch (e) {
      setActionError(t(errorMessageKey(errorCode(e))));
    }
    await refetch();
    setBusy(false);
  }

  async function change(values: Partial<BackupSettings>) {
    if (!userId) return;
    queryClient.setQueryData<State>(key, (old) =>
      old ? { ...old, settings: { ...old.settings, ...values } } : old,
    );
    try {
      await saveSettings(userId, values);
    } catch {
      setActionError(t('error.generic'));
      await refetch();
    }
  }

  const lastAt = query.data?.info?.found?.createdAt;
  const overdue = !!lastAt && isOverdue(settings.frequency, lastAt, query.data?.loadedAt ?? 0);

  return {
    overdue,
    connection: query.data?.connection ?? null,
    settings,
    info: query.data?.info ?? null,
    loading: query.isPending,
    error: actionError ?? errorText(query.error),
    notice,
    busy,
    run,
    running: run.state === 'running',
    change,
    reload: () => void refetch(),
    connect: () => act(async () => (await connectDrive(userId)).error),
    disconnect: (alsoDelete: boolean) =>
      act(async () => {
        if (alsoDelete) await deleteBackup(userId);
        const result = await disconnectDrive(userId);
        if (result.data && !result.data.revoked) setNotice(t('backup.notRevoked'));
        return result.error;
      }),
    setPassword: (password: string) => act(() => setBackupPassword(userId, password)),
    changePassword: (password: string) =>
      act(async () => {
        await changeBackupPassword(userId, password);
        setNotice(t('backup.password.changed'));
      }),
    erase: () => act(() => deleteBackup(userId)),
    /** Whether "Back up now" should ask before spending mobile data. */
    onMobileData: async () => !(await network()).wifi,
    backUp: (replace = false) => void startBackup(userId, { replace }),
    restore: (password: string) => void startRestore(userId, password),
    cancel: () => cancelRun(userId),
  };
}
