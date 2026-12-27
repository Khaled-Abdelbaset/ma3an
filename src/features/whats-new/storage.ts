import AsyncStorage from '@react-native-async-storage/async-storage';

import { RELEASES } from '@/i18n/whats-new';

import { currentRelease, decide, SEEN_KEY, type Section } from './logic';

let check: Promise<Section[] | null> | null = null;

export function markWhatsNewSeen(): Promise<void> {
  return AsyncStorage.setItem(SEEN_KEY, String(currentRelease(RELEASES))).catch(() => undefined);
}

async function run(): Promise<Section[] | null> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const decision = decide(RELEASES, keys, await AsyncStorage.getItem(SEEN_KEY));
    if (decision.kind === 'remember') await markWhatsNewSeen();
    return decision.kind === 'show' ? decision.sections : null;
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
export function checkWhatsNew(): Promise<Section[] | null> {
  check ??= run();
  return check;
}
