/**
 * The state of the backup that is running now, or of the last one since the app started. It lives
 * outside the screen, so leaving and coming back still shows it. Nothing calls `runBackup` yet: the
 * backup job will, once there are contents to back up.
 */
import { t } from '@/i18n';

import { uploadBackup } from './api';

export type BackupRun =
  | { state: 'idle' }
  /** The file is being put together, so there is no percentage yet. */
  | { state: 'preparing' }
  | { state: 'uploading'; sent: number; total: number }
  | { state: 'done' }
  | { state: 'failed'; error: string };

const IDLE: BackupRun = { state: 'idle' };

const runs = new Map<string, BackupRun>();
const listeners = new Set<() => void>();
/** Raised at sign-out, so a run that is still finishing cannot write its state back. */
let generation = 0;

export const getRun = (userId: string): BackupRun => runs.get(userId) ?? IDLE;

export const isRunning = (run: BackupRun) => run.state === 'preparing' || run.state === 'uploading';

export function subscribeRuns(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const notify = () => listeners.forEach((listener) => listener());

export function resetRuns() {
  generation += 1;
  runs.clear();
  notify();
}

/**
 * Makes the backup file with `prepare` and uploads it. `done` is reached only after Drive has the
 * whole file. While one runs, another call for the same account does nothing.
 */
export async function runBackup(
  userId: string,
  prepare: () => Promise<{ uri: string; name: string }>,
): Promise<BackupRun> {
  if (isRunning(getRun(userId))) return getRun(userId);
  const started = generation;
  const set = (run: BackupRun) => {
    if (started !== generation) return;
    runs.set(userId, run);
    notify();
  };
  set({ state: 'preparing' });
  let end: BackupRun;
  try {
    const { uri, name } = await prepare();
    const result = await uploadBackup(userId, uri, name, (sent, total) =>
      set({ state: 'uploading', sent, total }),
    );
    end = result.error === null ? { state: 'done' } : { state: 'failed', error: result.error };
  } catch {
    end = { state: 'failed', error: t('backup.err.prepare') };
  }
  set(end);
  return end;
}
