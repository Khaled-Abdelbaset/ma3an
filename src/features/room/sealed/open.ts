/**
 * Opens what the server holds sealed. Everything that reads such rows goes through here before
 * it reaches the screens or the phone's copy, so nothing above deals with encryption.
 */
import { loadKeysById } from '@/features/crypto/api';
import { openPayload, type ItemContext, type Payload } from '@/features/crypto/envelope';
import { pairSecret } from '@/features/crypto/keys';
import { cryptoSupported } from '@/features/crypto/primitives';

export type SealedColumns = {
  sealed?: string | null;
  sender_key?: string | null;
  recipient_key?: string | null;
  rev?: number | null;
};

/** A published key never changes, so it is asked for once. */
const publicKeys = new Map<string, string>();
const secrets = new Map<string, Uint8Array>();

/** Throws when the server cannot be asked: that is "later", not "cannot be opened". */
async function publicKey(keyId: string): Promise<string | null> {
  if (!publicKeys.has(keyId)) {
    for (const key of await loadKeysById([keyId])) publicKeys.set(key.keyId, key.publicKey);
  }
  return publicKeys.get(keyId) ?? null;
}

/**
 * The payload of a sealed row, or null when this phone can never open it (not its key, changed
 * on the way, or a build without crypto).
 */
export async function openValue(
  userId: string,
  row: SealedColumns,
  context: ItemContext,
): Promise<Payload | null> {
  const { sealed, sender_key: senderKey, recipient_key: recipientKey } = row;
  if (!sealed || !senderKey || !recipientKey || !cryptoSupported()) return null;
  const mine = context.senderId === userId;
  const myKey = mine ? senderKey : recipientKey;
  const theirKey = mine ? recipientKey : senderKey;
  const cacheKey = `${userId}:${myKey}:${theirKey}`;
  let secret = secrets.get(cacheKey);
  if (!secret) {
    const theirs = await publicKey(theirKey);
    const made = theirs ? await pairSecret(userId, myKey, theirs) : null;
    if (!made) return null;
    secrets.set(cacheKey, made);
    secret = made;
  }
  try {
    return openPayload({ senderKey, recipientKey, secret }, context, row.rev ?? 1, sealed);
  } catch {
    return null;
  }
}
