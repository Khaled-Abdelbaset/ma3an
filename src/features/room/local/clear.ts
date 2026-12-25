/** PB2: everything the Room keeps on this phone goes: sign-out, or the session ended. */
import { Image } from 'expo-image';

import { roomStore } from './index';

export async function clearRoomCopy(): Promise<void> {
  await roomStore.wipe();
  // The pictures the list and the viewer cached are the same private photos.
  await Image.clearMemoryCache()?.catch(() => false);
  await Image.clearDiskCache()?.catch(() => false);
}
