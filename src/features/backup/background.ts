/**
 * Automatic backup while the app is closed (PRIVACY_DESIGN.md §9.2), with Android's WorkManager.
 * It runs when the phone allows, never at a promised time. A build without the native modules
 * does nothing here, and the backup then runs when the app is opened.
 */
import { requireOptionalNativeModule } from 'expo';

const TASK = 'ma3an-backup';
/** Minutes. It wakes twice a day and backs up only when the chosen period has passed. */
const INTERVAL = 12 * 60;

const supported = () =>
  !!requireOptionalNativeModule('ExpoBackgroundTask') &&
  !!requireOptionalNativeModule('ExpoTaskManager');

function modules() {
  /* eslint-disable @typescript-eslint/no-require-imports */
  return {
    tasks: require('expo-task-manager') as typeof import('expo-task-manager'),
    background: require('expo-background-task') as typeof import('expo-background-task'),
  };
  /* eslint-enable @typescript-eslint/no-require-imports */
}

/** Must run when the JavaScript is loaded, before Android can ask for the task. */
export function defineBackupTask() {
  if (!supported()) return;
  const { tasks, background } = modules();
  tasks.defineTask(TASK, async () => {
    try {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const { supabase } = require('@/lib/supabase') as typeof import('@/lib/supabase');
      const { runIfDue } = require('./service') as typeof import('./service');
      /* eslint-enable @typescript-eslint/no-require-imports */
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      const run = userId ? await runIfDue(userId) : null;
      return run?.state === 'failed'
        ? background.BackgroundTaskResult.Failed
        : background.BackgroundTaskResult.Success;
    } catch {
      return background.BackgroundTaskResult.Failed;
    }
  });
}

/** Asks Android to wake the task, or to stop. Safe to repeat. */
export async function scheduleBackupTask(on: boolean): Promise<void> {
  if (!supported()) return;
  const { tasks, background } = modules();
  const registered = await tasks.isTaskRegisteredAsync(TASK);
  if (on && !registered) await background.registerTaskAsync(TASK, { minimumInterval: INTERVAL });
  else if (!on && registered) await background.unregisterTaskAsync(TASK);
}
