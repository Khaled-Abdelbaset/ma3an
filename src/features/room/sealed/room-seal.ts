/**
 * What the Room is like right now for the values that stay on the server (PRIVACY_DESIGN.md §14):
 * readable as before, or sealed with the Room key. Every api that reads or writes such a value
 * asks here, so screens only ever see plain rows.
 */
import { loadKeysById } from '@/features/crypto/api';
import { findRoomKey, keepRoomKey, pairSecret } from '@/features/crypto/keys';
import { cryptoSupported } from '@/features/crypto/primitives';
import {
  openRoomValue,
  sealRoomValue,
  unwrapRoomKey,
  type RoomTable,
} from '@/features/crypto/room-key';
import { supabase } from '@/lib/supabase';

import { currentUserId } from './sealing';

export type SealedRoomColumns = { sealed?: string | null; epoch?: number | null };

export type RoomState = {
  userId: string;
  ownerId: string;
  /** The Room takes only sealed values. */
  switched: boolean;
  epoch: number;
  /** A member left: the next write needs a new key first. */
  keyStale: boolean;
  /** The owner's yes to replacing the old readable rows. */
  sealOld: boolean;
  /** The current key, when this phone has it. */
  key: string | null;
};

const KEEP_MS = 15_000;
const cache = new Map<string, { at: number; state: Promise<RoomState> }>();

/** After the switch, a new wrap or a new epoch. */
export function forgetRoomState(spaceId?: string): void {
  if (spaceId) cache.delete(spaceId);
  else cache.clear();
}

/** The key of one epoch: from this phone, else from the wrap the other phone left for me. */
export async function roomKeyOf(
  userId: string,
  spaceId: string,
  epoch: number,
): Promise<string | null> {
  if (epoch < 1) return null;
  const kept = await findRoomKey(userId, spaceId, epoch);
  if (kept) return kept;
  const { data, error } = await supabase
    .from('room_key_wraps')
    .select('sender_key, recipient_key, wrapped')
    .eq('space_id', spaceId)
    .eq('user_id', userId)
    .eq('epoch', epoch)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const [sender] = await loadKeysById([data.sender_key]);
  if (!sender) return null;
  const secret = await pairSecret(userId, data.recipient_key, sender.publicKey);
  if (!secret) return null;
  try {
    const context = {
      spaceId,
      epoch,
      senderKey: data.sender_key,
      recipientKey: data.recipient_key,
    };
    const key = unwrapRoomKey(secret, context, data.wrapped);
    await keepRoomKey(userId, spaceId, epoch, key);
    return key;
  } catch {
    return null;
  }
}

async function read(spaceId: string): Promise<RoomState> {
  const userId = await currentUserId();
  const { data, error } = await supabase
    .from('spaces')
    .select('owner_id, sealed_from, key_epoch, key_stale, seal_old_ok')
    .eq('id', spaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const epoch = data?.key_epoch ?? 0;
  return {
    userId,
    ownerId: data?.owner_id ?? '',
    switched: !!data?.sealed_from,
    epoch,
    keyStale: !!data?.key_stale,
    sealOld: !!data?.seal_old_ok,
    key: await roomKeyOf(userId, spaceId, epoch),
  };
}

export function roomState(spaceId: string): Promise<RoomState> {
  const known = cache.get(spaceId);
  if (known && Date.now() - known.at < KEEP_MS) return known.state;
  const state = read(spaceId);
  cache.set(spaceId, { at: Date.now(), state });
  state.then(
    // Without the key, ask again next time: the other phone may have just sent it.
    (value) => {
      if (value.switched && !value.key) cache.delete(spaceId);
    },
    () => cache.delete(spaceId),
  );
  return state;
}

export type RoomWriter =
  /** Write as before. */
  | { mode: 'plain' }
  | { mode: 'sealed'; epoch: number; seal: (rowId: string, value: object) => string }
  /** Sealed Room, and this phone cannot seal yet. */
  | { mode: 'locked' };

/** Asked at the moment of writing. Throws when the server cannot be asked. */
export async function roomWriter(spaceId: string, table: RoomTable): Promise<RoomWriter> {
  if (!cryptoSupported()) return { mode: 'plain' };
  const state = await roomState(spaceId);
  if (!state.switched) return { mode: 'plain' };
  const { key, epoch } = state;
  if (!key || state.keyStale) return { mode: 'locked' };
  return {
    mode: 'sealed',
    epoch,
    seal: (rowId, value) => sealRoomValue(key, { table, spaceId, rowId, epoch }, value),
  };
}

/**
 * The value of a sealed row, or null when this phone cannot open it. Throws when the server
 * cannot be asked: a list with rows missing must not be taken for the whole list (a date left out
 * would lose its reminder).
 */
export async function openRoomRow<T>(
  spaceId: string,
  table: RoomTable,
  rowId: string,
  row: SealedRoomColumns,
): Promise<T | null> {
  const { sealed, epoch } = row;
  if (!sealed || !epoch || !cryptoSupported()) return null;
  const state = await roomState(spaceId);
  const key = epoch === state.epoch ? state.key : await roomKeyOf(state.userId, spaceId, epoch);
  if (!key) return null;
  try {
    return openRoomValue<T>(key, { table, spaceId, rowId, epoch }, sealed);
  } catch {
    return null;
  }
}
