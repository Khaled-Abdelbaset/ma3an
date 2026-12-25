/** The rules about phone keys, with no phone or server in them. */

/** A key pair as kept on the phone, both halves as base64. */
export type DeviceKey = { keyId: string; publicKey: string; privateKey: string };

export type Keyring = {
  v: 1;
  current: DeviceKey;
  /** Keys this phone had before, newest first: old items are still opened with them. */
  earlier: DeviceKey[];
  /** The server's current key id when `current` was made, so a late publish takes over nothing. */
  replaces: string | null;
  /** The Room keys this phone holds (§14.1). In the ring, so a backup carries them. */
  rooms?: RoomKey[];
};

export type RoomKey = { spaceId: string; epoch: number; /** Base64. */ key: string };

/** A published key, as the server lists it. */
export type ServerKey = {
  keyId: string;
  publicKey: string;
  replaced: boolean;
  /** What the phone before this one had heard of; null or missing when unknown. */
  deliveredBefore?: string | null;
};

/** Secure store values are small; older keys than this can only matter for very old items. */
export const EARLIER_KEYS_KEPT = 8;

export type StartAction =
  /** No key anywhere: make one and publish it. */
  | 'create'
  /** Made here but not yet on the server. */
  | 'publish'
  | 'ready'
  /** A newer key exists: this account is now used on another phone. */
  | 'replaced'
  /** The server has a key and this phone has none: the person chooses, nothing is published. */
  | 'choose';

/** PRIVACY_DESIGN.md §3.4: what to do when the app starts signed in. */
export function startAction(ring: Keyring | null, mine: ServerKey[]): StartAction {
  const current = mine.find((key) => !key.replaced);
  if (!ring) return current ? 'choose' : 'create';
  const published = mine.find((key) => key.keyId === ring.current.keyId);
  if (published) return published.replaced ? 'replaced' : 'ready';
  if (!current || current.keyId === ring.replaces) return 'publish';
  // Never published, and another phone got there meanwhile: this key is of no use.
  return 'choose';
}

/** The ring after a new key takes over on this phone. An unpublished key is not kept. */
export function withNewKey(ring: Keyring | null, key: DeviceKey, mine: ServerKey[]): Keyring {
  const published = new Set(mine.map((k) => k.keyId));
  const before = ring ? [ring.current, ...ring.earlier] : [];
  return {
    v: 1,
    current: key,
    earlier: before.filter((k) => published.has(k.keyId)).slice(0, EARLIER_KEYS_KEPT),
    replaces: mine.find((k) => !k.replaced)?.keyId ?? null,
    ...(ring?.rooms ? { rooms: ring.rooms } : {}),
  };
}

export function findKey(ring: Keyring | null, keyId: string): DeviceKey | null {
  if (!ring) return null;
  return [ring.current, ...ring.earlier].find((key) => key.keyId === keyId) ?? null;
}

const isKey = (value: unknown): value is DeviceKey => {
  const key = value as Partial<DeviceKey> | null;
  return (
    typeof key?.keyId === 'string' &&
    typeof key.publicKey === 'string' &&
    typeof key.privateKey === 'string'
  );
};

const isRoomKey = (value: unknown): value is RoomKey => {
  const room = value as Partial<RoomKey> | null;
  return (
    typeof room?.spaceId === 'string' &&
    typeof room.epoch === 'number' &&
    typeof room.key === 'string'
  );
};

/** The first of each Room and epoch wins. */
export function mergeRoomKeys(first: RoomKey[] = [], second: RoomKey[] = []): RoomKey[] {
  const seen = new Set<string>();
  return [...first, ...second].filter((room) => {
    const id = `${room.spaceId}:${room.epoch}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** What was stored, or null when there is nothing usable. */
export function parseKeyring(raw: string | null): Keyring | null {
  if (!raw) return null;
  try {
    const ring = JSON.parse(raw) as Partial<Keyring>;
    if (ring.v !== 1 || !isKey(ring.current) || !Array.isArray(ring.earlier)) return null;
    return {
      v: 1,
      current: ring.current,
      earlier: ring.earlier.filter(isKey),
      replaces: typeof ring.replaces === 'string' ? ring.replaces : null,
      ...(Array.isArray(ring.rooms) ? { rooms: ring.rooms.filter(isRoomKey) } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Is my partner on another phone than the last time this phone looked? Seeing their first key is
 * not a change, and neither is finding none.
 */
export function partnerKeyChanged(seen: string | null, current: string | null): boolean {
  return seen !== null && current !== null && seen !== current;
}
