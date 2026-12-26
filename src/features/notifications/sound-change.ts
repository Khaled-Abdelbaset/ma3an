import { registerPushSounds } from '@/features/push/register';
import { setupChannels } from '@/features/reminders/notifications';
import { requestReminderSync } from '@/features/reminders/sync';

import { loadSounds, saveSounds } from './sound-store';
import { soundTags, type SoundSettings } from './sounds';

/**
 * Switches this phone to other sounds, in an order that never leaves a push without its channel:
 * make the new channels, tell the server, and only then delete the old ones. False (offline, or
 * the server does not have the sound columns yet) keeps the old sounds.
 */
export async function changeSounds(next: SoundSettings): Promise<boolean> {
  const previous = await loadSounds();
  await saveSounds(next);
  const made = await setupChannels({ removeOld: false });
  if (!made || !(await registerPushSounds(soundTags(next)))) {
    await saveSounds(previous);
    await setupChannels();
    return false;
  }
  await setupChannels();
  // The scheduled reminders still name the old channels.
  requestReminderSync();
  return true;
}
