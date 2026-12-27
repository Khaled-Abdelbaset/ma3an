import AsyncStorage from '@react-native-async-storage/async-storage';

import { RELEASES, type ReleaseNote } from '@/i18n/whats-new';

import { currentRelease, decide, SEEN_KEY } from './logic';

let check: Promise<ReleaseNote[] | null> | null = null;

export function markWhatsNewSeen(): Promise<void> {
  return AsyncStorage.setItem(SEEN_KEY, String(currentRelease(RELEASES))).catch(() => undefined);
}

async function run(): Promise<ReleaseNote[] | null> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const decision = decide(RELEASES, keys, await AsyncStorage.getItem(SEEN_KEY));
    if (decision.kind === 'remember') await markWhatsNewSeen();
    return decision.kind === 'show' ? decision.notes : null;
  } catch {
    // Storage could not be read: say nothing, and ask again next start.
    return null;
  }
}

/**
 * The notes to show on this run, or null. It runs once per run. The first call must come before
 * the app writes anything (the root layout calls it as the code loads): afterwards a fresh
 * install would look like an old one.
 */
export function checkWhatsNew(): Promise<ReleaseNote[] | null> {
  check ??= run();
  return check;
}
