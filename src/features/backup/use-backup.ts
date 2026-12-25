import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { t } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { connectDrive, disconnectDrive, listBackups, loadConnection, type Connection } from './api';
import { summarizeBackups } from './logic';
import { getRun, isRunning, subscribeRuns } from './run';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type BackupSettings } from './settings';

type State = {
  connection: Connection;
  settings: BackupSettings;
  summary: ReturnType<typeof summarizeBackups>;
  /** Set when the account is fine but its files could not be listed. */
  listError: string | null;
};

/** Everything the Backup screen shows and does. */
export function useBackup() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const key = queryKeys.backup(userId ?? '');

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<State> => {
      const connection = unwrap(await loadConnection(userId as string));
      const settings = await loadSettings(userId as string);
      if (connection.state !== 'connected') {
        return { connection, settings, summary: null, listError: null };
      }
      const files = await listBackups(userId as string);
      return {
        connection,
        settings,
        summary: summarizeBackups(files.data ?? []),
        listError: files.error,
      };
    },
    enabled: !!userId,
    ...cacheOptions('backup'),
  });

  const current = useSyncExternalStore(subscribeRuns, () => getRun(userId ?? ''));
  const { refetch } = query;
  // A finished backup changes the date and size in Drive.
  useEffect(() => {
    if (current.state === 'done') void refetch();
  }, [current.state, refetch]);

  async function run(work: () => Promise<void>) {
    if (busy || !userId) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    await work();
    await query.refetch();
    setBusy(false);
  }

  const connect = () =>
    run(async () => {
      const result = await connectDrive(userId as string);
      setActionError(result.error);
    });

  const disconnect = () =>
    run(async () => {
      const result = await disconnectDrive(userId as string);
      setActionError(result.error);
      if (result.data && !result.data.revoked) setNotice(t('backup.notRevoked'));
    });

  async function change(values: Partial<BackupSettings>) {
    if (!userId) return;
    queryClient.setQueryData<State>(key, (old) =>
      old ? { ...old, settings: { ...old.settings, ...values } } : old,
    );
    try {
      await saveSettings(userId, values);
    } catch {
      setActionError(t('error.generic'));
      await query.refetch();
    }
  }

  return {
    connection: query.data?.connection ?? null,
    settings: query.data?.settings ?? DEFAULT_SETTINGS,
    summary: query.data?.summary ?? null,
    listError: query.data?.listError ?? null,
    loading: query.isPending,
    error: actionError ?? errorText(query.error),
    notice,
    busy,
    run: current,
    running: isRunning(current),
    connect,
    disconnect,
    change,
    reload: () => void query.refetch(),
  };
}
