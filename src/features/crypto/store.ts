/**
 * The private keys, in the Android Keystore-backed secure store, one ring per account. They stay
 * through sign-out, so signing in again on the same phone does not lose the Room.
 */
import { parseKeyring, type Keyring } from './logic';

const storeKey = (userId: string) => `ma3an.keys.${userId}`;

/** Loaded on use: an older build has no secure store (`cryptoSupported()` is false there). */
function secureStore(): typeof import('expo-secure-store') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-secure-store');
}

/** Throws when the store cannot be read, which must never be taken for "no key". */
export async function loadKeyring(userId: string): Promise<Keyring | null> {
  const { getItemAsync } = secureStore();
  return parseKeyring(await getItemAsync(storeKey(userId)));
}

export async function saveKeyring(userId: string, ring: Keyring): Promise<void> {
  const { setItemAsync } = secureStore();
  await setItemAsync(storeKey(userId), JSON.stringify(ring));
}
