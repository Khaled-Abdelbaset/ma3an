import { loadSpecialDates } from '@/features/dates/api';
import { buildDateReminders } from '@/features/dates/reminders';
import { loadPreferences } from '@/features/notifications/api';
import { loadSitReminderSources } from '@/features/sitdown/api';
import { buildSitReminders } from '@/features/sitdown/reminders';
import { loadYearReminderSources } from '@/features/yearend/api';
import { buildYearReminders } from '@/features/yearend/reminders';
import { isCategoryEnabled } from '@/features/notifications/channels';
import { remindableHabits } from '@/features/notifications/logic';
import { toLocalDateString } from '@/lib/date';

import { loadReminderSource } from './api';
import {
  cancelAllReminders,
  getPermissionState,
  replaceScheduledReminders,
  setupNotifications,
  type PermissionState,
} from './notifications';
import { buildReminderPlan } from './plan';

export type SyncOutcome = {
  /** How many habits with a reminder the user has. */
  habitsWithReminder: number;
  permission: PermissionState;
};

let running: Promise<SyncOutcome | null> | null = null;
let again = false;

/**
 * Reads my habits, special dates and sit-downs and re-schedules this phone's reminders from them. Runs one at a time: a call
 * that arrives while another is running makes it go once more afterwards, so the last change
 * always wins and two runs never schedule twice. Returns null when it could not load (offline);
 * the old reminders then stay as they are.
 */
export function syncReminders(userId: string): Promise<SyncOutcome | null> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      let outcome: SyncOutcome | null = null;
      do {
        again = false;
        outcome = await runOnce(userId);
      } while (again);
      if (outcome) for (const listener of outcomeListeners) listener(outcome);
      return outcome;
    } finally {
      running = null;
    }
  })();
  return running;
}

async function runOnce(userId: string): Promise<SyncOutcome | null> {
  await setupNotifications();
  const now = new Date();
  const source = await loadReminderSource(userId, toLocalDateString(now));
  if (source.error !== null) return null;
  // Everything scheduled is replaced below, so half an answer must not replace anything.
  const dates = await loadSpecialDates();
  if (dates.error !== null) return null;
  const sits = await loadSitReminderSources();
  if (sits.error !== null) return null;
  const years = await loadYearReminderSources();
  if (years.error !== null) return null;

  const permission = await getPermissionState();
  // MA3-38: a space whose reminders are switched off keeps its habits but stays silent here.
  // Offline, the switches cannot be read, so every reminder stays on rather than none.
  const prefs = await loadPreferences();
  const habits =
    prefs.error === null ? remindableHabits(source.data.habits, prefs.data) : source.data.habits;
  const remindable =
    prefs.error === null
      ? dates.data.filter((d) => isCategoryEnabled(prefs.data, 'reminders', d.spaceId))
      : dates.data;
  const sitting =
    prefs.error === null
      ? sits.data.filter((s) => isCategoryEnabled(prefs.data, 'reminders', s.spaceId))
      : sits.data;
  const yearly =
    prefs.error === null
      ? years.data.filter((y) => isCategoryEnabled(prefs.data, 'reminders', y.spaceId))
      : years.data;
  const plan =
    permission === 'granted'
      ? [
          ...buildReminderPlan({
            habits,
            spaceTitles: source.data.spaceTitles,
            finishedToday: source.data.finishedToday,
            now,
          }),
          ...buildDateReminders(remindable, toLocalDateString(now), now),
          ...sitting.flatMap((source) => buildSitReminders({ ...source, now })),
          ...yearly.flatMap((source) => buildYearReminders({ ...source, now })),
        ]
      : [];
  try {
    await replaceScheduledReminders(plan);
  } catch {
    // Scheduling can fail on unusual devices; the next sync tries again.
  }
  return { habitsWithReminder: source.data.habits.length, permission };
}

/** Sign-out: nothing of this account may fire on this phone any more. */
export async function clearReminders(): Promise<void> {
  await cancelAllReminders();
}

const outcomeListeners = new Set<(outcome: SyncOutcome) => void>();

/** Called after every successful sync, so other features can react to the permission state. */
export function onSyncOutcome(listener: (outcome: SyncOutcome) => void): () => void {
  outcomeListeners.add(listener);
  return () => outcomeListeners.delete(listener);
}

// --- "please sync now" from anywhere (habit form, leaving a space) -----------------------

type Listener = (options: { askAgain: boolean }) => void;
const listeners = new Set<Listener>();

export function onSyncRequested(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Asks the running app to sync. `askAgain` lets the permission explanation show once more. */
export function requestReminderSync(options: { askAgain?: boolean } = {}): void {
  for (const listener of listeners) listener({ askAgain: options.askAgain ?? false });
}
