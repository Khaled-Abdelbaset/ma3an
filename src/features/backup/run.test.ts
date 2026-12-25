import { BackupError } from './errors';
import { cancelRun, getRun, resetRuns, runJob, setWaiting, subscribeRuns } from './run';

const ok = { missing: 0, chats: true };

beforeEach(resetRuns);

it('shows the steps and then the result', async () => {
  const seen: string[] = [];
  const stop = subscribeRuns(() => seen.push(getRun('u1').state));
  await runJob('u1', 'backup', async (watch) => {
    watch.report({ step: 'files', done: 0, total: 2 });
    return ok;
  });
  stop();
  expect(seen).toEqual(['running', 'running', 'done']);
  expect(getRun('u2')).toEqual({ state: 'idle' });
});

it('keeps the reason of a failure, and runs one job at a time', async () => {
  const first = runJob('u1', 'backup', async () => {
    throw new BackupError('full');
  });
  setWaiting('u1', 'wifi');
  await expect(runJob('u1', 'restore', async () => ok)).resolves.toMatchObject({ job: 'backup' });
  await expect(first).resolves.toEqual({ state: 'failed', job: 'backup', code: 'full' });
});

it('cancels at the next safe point and goes back to idle', async () => {
  const run = runJob('u1', 'backup', async (watch) => {
    await Promise.resolve();
    if (watch.cancelled()) throw new BackupError('cancelled');
    return ok;
  });
  cancelRun('u1');
  await expect(run).resolves.toEqual({ state: 'idle' });
});

it('cancels at sign-out and writes nothing back', async () => {
  let cancelled = false;
  const run = runJob('u1', 'backup', async (watch) => {
    await Promise.resolve();
    cancelled = watch.cancelled();
    return ok;
  });
  resetRuns();
  await run;
  expect(cancelled).toBe(true);
  expect(getRun('u1')).toEqual({ state: 'idle' });
});
