/** Putting the phone keys of a backup back (PRIVACY_DESIGN.md §9.2, restore). */
import { checkDeviceKey, exportKeyring, importKeyring, startFresh } from '@/features/crypto/keys';
import { EARLIER_KEYS_KEPT, mergeRoomKeys, type Keyring } from '@/features/crypto/logic';

/** This phone's own current key stays current; the backup's keys are added to the earlier ones. */
export function mergeKeyrings(here: Keyring | null, backup: Keyring): Keyring {
  if (!here) return backup;
  const seen = new Set([here.current.keyId]);
  const earlier = [...here.earlier, backup.current, ...backup.earlier].filter((key) => {
    if (seen.has(key.keyId)) return false;
    seen.add(key.keyId);
    return true;
  });
  const rooms = mergeRoomKeys(here.rooms, backup.rooms);
  return {
    ...here,
    earlier: earlier.slice(0, EARLIER_KEYS_KEPT),
    ...(rooms.length > 0 ? { rooms } : {}),
  };
}

export async function restoreKeyring(userId: string, backup: Keyring): Promise<void> {
  await importKeyring(userId, mergeKeyrings(await exportKeyring(userId), backup));
  // The account moved on since the backup (a "start fresh" after it): take it over again, which
  // keeps the restored keys for what was sealed to them.
  if ((await checkDeviceKey(userId)).state === 'replaced') await startFresh(userId);
}
