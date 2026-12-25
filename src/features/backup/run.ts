/**
 * The backup or restore that is running, or the end of the last one since the app started. It lives
 * outside the screen, so leaving and coming back still shows it. One at a time per account.
 */
import type { Step, Watch } from './engine';
import { errorCode, type BackupErrorCode } from './errors';

export type Job = 'backup' | 'restore';

export type BackupRun =
  | { state: 'idle' }
  /** An automatic backup is due and the phone is not on the right network. */
  | { state: 'waiting'; on: 'wifi' | 'internet' }
  | { state: 'running'; job: Job; step: Step; cancelling: boolean }
  | { state: 'done'; job: Job; missing: number; chats: boolean }
  | { state: 'failed'; job: Job; code: BackupErrorCode };

const IDLE: BackupRun = { state: 'idle' };

const runs = new Map<string, BackupRun>();
const listeners = new Set<() => void>();
/** Raised at sign-out: what is still running is cancelled and cannot write its state back. */
let generation = 0;

export const getRun = (userId: string): BackupRun => runs.get(userId) ?? IDLE;

export function subscribeRuns(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const notify = () => listeners.forEach((listener) => listener());

function set(userId: string, run: BackupRun) {
  runs.set(userId, run);
  notify();
}

export function resetRuns() {
  generation += 1;
  runs.clear();
  notify();
}

export function setWaiting(userId: string, on: 'wifi' | 'internet') {
  if (getRun(userId).state !== 'running') set(userId, { state: 'waiting', on });
}

/** Asks the running job to stop at its next safe point. */
export function cancelRun(userId: string) {
  const run = getRun(userId);
  if (run.state === 'running') set(userId, { ...run, cancelling: true });
}

/** Runs `work` unless something already runs for this account; then it answers with that. */
export async function runJob(
  userId: string,
  job: Job,
  work: (watch: Watch) => Promise<{ missing: number; chats: boolean }>,
): Promise<BackupRun> {
  if (getRun(userId).state === 'running') return getRun(userId);
  const started = generation;
  const current = () => started === generation;
  set(userId, { state: 'running', job, step: { step: 'preparing' }, cancelling: false });

  const watch: Watch = {
    report: (step) => {
      const run = getRun(userId);
      if (current() && run.state === 'running') set(userId, { ...run, step });
    },
    cancelled: () => {
      const run = getRun(userId);
      return !current() || (run.state === 'running' && run.cancelling);
    },
  };

  let end: BackupRun;
  try {
    const { missing, chats } = await work(watch);
    end = { state: 'done', job, missing, chats };
  } catch (e) {
    const code = errorCode(e);
    end = code === 'cancelled' ? IDLE : { state: 'failed', job, code };
  }
  if (current()) set(userId, end);
  return end;
}
