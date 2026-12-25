/**
 * This phone's key and the partner's (PRIVACY_DESIGN.md §3). This is the interface encryption
 * (PB4) and backup (PB7, PB8) build on.
 */
import { newClientId } from '@/features/room/logic';

import { loadKeys, publishKey } from './api';
import { fromBase64, toBase64 } from './bytes';
import {
  findKey,
  mergeRoomKeys,
  startAction,
  withNewKey,
  type Keyring,
  type ServerKey,
} from './logic';
import { cryptoSupported, generateKeyPair, sharedSecret } from './primitives';
import { loadKeyring, saveKeyring } from './store';

export type KeyState =
  /** My key is published: items can be sealed. */
  | { state: 'ready'; keyId: string; publicKey: string }
  /** Restore or start fresh: nothing is published until the person chooses. */
  | { state: 'needsChoice' }
  | { state: 'replaced' }
  /** The server or the secure store did not answer; ask again later. */
  | { state: 'unavailable' }
  /** A build without the native crypto modules. */
  | { state: 'unsupported' };

/** One key change at a time: two checks at start must not make two keys. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

async function publish(ring: Keyring): Promise<KeyState> {
  const { keyId, publicKey } = ring.current;
  const row = await publishKey(keyId, publicKey);
  return row.replaced ? { state: 'replaced' } : { state: 'ready', keyId, publicKey };
}

/** Saved before it is published, so the server never holds a key this phone has lost. */
async function makeKey(userId: string, ring: Keyring | null, mine: ServerKey[]) {
  const pair = generateKeyPair();
  const next = withNewKey(
    ring,
    {
      keyId: newClientId(),
      publicKey: toBase64(pair.publicKey),
      privateKey: toBase64(pair.privateKey),
    },
    mine,
  );
  await saveKeyring(userId, next);
  return publish(next);
}

/** The start-up check (§3.4). Makes and publishes a key when there is none anywhere. */
export function checkDeviceKey(userId: string): Promise<KeyState> {
  if (!cryptoSupported()) return Promise.resolve({ state: 'unsupported' });
  return inTurn(async (): Promise<KeyState> => {
    try {
      const ring = await loadKeyring(userId);
      const mine = await loadKeys(userId);
      switch (startAction(ring, mine)) {
        case 'create':
          return await makeKey(userId, ring, mine);
        case 'publish':
          return await publish(ring as Keyring);
        case 'ready': {
          const { keyId, publicKey } = (ring as Keyring).current;
          return { state: 'ready', keyId, publicKey };
        }
        case 'replaced':
          return { state: 'replaced' };
        case 'choose':
          return { state: 'needsChoice' };
      }
    } catch {
      return { state: 'unavailable' };
    }
  });
}

/** "Start fresh": a new key takes over the account, and what was sealed for the old one is lost. */
export function startFresh(userId: string): Promise<KeyState> {
  if (!cryptoSupported()) return Promise.resolve({ state: 'unsupported' });
  return inTurn(async (): Promise<KeyState> => {
    try {
      const ring = await loadKeyring(userId);
      return await makeKey(userId, ring, await loadKeys(userId));
    } catch {
      return { state: 'unavailable' };
    }
  });
}

/** For backup and restore: the whole ring, private keys included. Never send it anywhere unsealed. */
export const exportKeyring = loadKeyring;
export function importKeyring(userId: string, ring: Keyring): Promise<void> {
  return inTurn(() => saveKeyring(userId, ring));
}

export async function findRoomKey(
  userId: string,
  spaceId: string,
  epoch: number,
): Promise<string | null> {
  const ring = await loadKeyring(userId);
  return ring?.rooms?.find((r) => r.spaceId === spaceId && r.epoch === epoch)?.key ?? null;
}

/** Kept beside the phone keys. The first key of a Room and epoch stays. */
export function keepRoomKey(userId: string, spaceId: string, epoch: number, key: string) {
  return inTurn(async () => {
    const ring = await loadKeyring(userId);
    if (!ring) throw new Error('no keyring');
    await saveKeyring(userId, {
      ...ring,
      rooms: mergeRoomKeys(ring.rooms, [{ spaceId, epoch, key }]),
    });
  });
}

/**
 * The secret two keys share, from this phone's side: `myKeyId` is one of my keys (current or
 * earlier) and `partnerPublicKey` one of theirs. Null when this phone never had `myKeyId`.
 */
export async function pairSecret(
  userId: string,
  myKeyId: string,
  partnerPublicKey: string,
): Promise<Uint8Array | null> {
  const key = findKey(await loadKeyring(userId), myKeyId);
  if (!key) return null;
  return sharedSecret(fromBase64(key.privateKey), fromBase64(partnerPublicKey));
}

export type SealingKeys =
  | {
      ok: true;
      senderKey: string;
      recipientKey: string;
      secret: Uint8Array;
    }
  | { ok: false; reason: Exclude<KeyState['state'], 'ready'> | 'noPartnerKey' };

/**
 * What sealing an item needs, asked at the moment of sending so it is always the current keys.
 * `noPartnerKey`: their app is not updated yet, so the item waits.
 */
export async function sealingKeys(userId: string, partnerId: string): Promise<SealingKeys> {
  const mine = await checkDeviceKey(userId);
  if (mine.state !== 'ready') return { ok: false, reason: mine.state };
  try {
    const theirs = (await loadKeys(partnerId)).find((key) => !key.replaced);
    if (!theirs) return { ok: false, reason: 'noPartnerKey' };
    const secret = await pairSecret(userId, mine.keyId, theirs.publicKey);
    if (!secret) return { ok: false, reason: 'unavailable' };
    return { ok: true, senderKey: mine.keyId, recipientKey: theirs.keyId, secret };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
