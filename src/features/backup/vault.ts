/**
 * The backup's master key on this phone, in the Keystore-backed secure store, so automatic backups
 * never ask for the password. One per account; it stays through sign-out, like the phone's keys.
 */
import type { Wrapped } from './format';

export type StoredKey = Wrapped & { master: string };

const storeKey = (userId: string) => `ma3an.backup-key.${userId}`;

/** Loaded on use: an older build has no secure store. */
function secureStore(): typeof import('expo-secure-store') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-secure-store');
}

export const vault = {
  async load(userId: string): Promise<StoredKey | null> {
    const raw = await secureStore().getItemAsync(storeKey(userId));
    return raw ? (JSON.parse(raw) as StoredKey) : null;
  },
  async save(userId: string, key: StoredKey): Promise<void> {
    await secureStore().setItemAsync(storeKey(userId), JSON.stringify(key));
  },
  async remove(userId: string): Promise<void> {
    await secureStore().deleteItemAsync(storeKey(userId));
  },
};

export type Vault = typeof vault;
