/**
 * What the Room key gate does (PRIVACY_DESIGN.md §14): reads what it needs to decide, hands the
 * key to the other phone, switches the Room, makes a new key after someone left, and replaces the
 * old readable rows once the owner said yes.
 */
import { loadKeys } from '@/features/crypto/api';
import { checkDeviceKey, findRoomKey, keepRoomKey, pairSecret } from '@/features/crypto/keys';
import { newRoomKey, sealRoomValue, wrapRoomKey, type RoomTable } from '@/features/crypto/room-key';
import { roomStep, type RoomStep } from '@/features/crypto/room-steps';
import { supabase } from '@/lib/supabase';

import { reactionRowId } from '@/features/reactions/api';

import { forgetRoomState, openRoomRow, roomState } from './room-seal';
import { currentUserId, partnerOf } from './sealing';

export type RoomKeyStatus = { step: RoomStep; partnerName: string };

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}

export async function roomKeyStatus(spaceId: string): Promise<RoomKeyStatus> {
  const userId = await currentUserId();
  forgetRoomState(spaceId);
  const state = await roomState(spaceId);
  const partnerId = await partnerOf(spaceId, userId);
  const partnerKey = partnerId
    ? ((await loadKeys(partnerId)).find((key) => !key.replaced)?.keyId ?? null)
    : null;
  const wraps = check(
    await supabase
      .from('room_key_wraps')
      .select('user_id, sender_id, sender_key, recipient_key')
      .eq('space_id', spaceId)
      .eq('epoch', state.epoch),
  );
  const profile = partnerId
    ? check(await supabase.from('profiles').select('name').eq('id', partnerId).maybeSingle())
    : null;
  const step = roomStep({
    me: userId,
    ownerId: state.ownerId,
    partnerId,
    partnerKey,
    switched: state.switched,
    epoch: state.epoch,
    keyStale: state.keyStale,
    hasKey: !!state.key,
    sealOld: state.sealOld,
    wraps: (wraps ?? []).map((w) => ({
      userId: w.user_id,
      senderId: w.sender_id,
      senderKey: w.sender_key,
      recipientKey: w.recipient_key,
    })),
  });
  return { step, partnerName: profile?.name ?? '' };
}

/** The yes: the current Room key (made now if there is none) for the other phone, then switch. */
export async function shareRoomKey(spaceId: string): Promise<void> {
  const userId = await currentUserId();
  const mine = await checkDeviceKey(userId);
  const partnerId = await partnerOf(spaceId, userId);
  if (mine.state !== 'ready' || !partnerId) throw new Error('not_ready');
  const theirs = (await loadKeys(partnerId)).find((key) => !key.replaced);
  if (!theirs) throw new Error('not_ready');

  forgetRoomState(spaceId);
  const state = await roomState(spaceId);
  const epoch = Math.max(state.epoch, 1);
  if (!state.key && state.epoch > 0) throw new Error('no_room_key');
  // Kept before it is sent: a key the other phone has and this one lost would be of no use. The
  // first one kept stays, so a second try after a failed send sends the same key.
  if (!state.key) await keepRoomKey(userId, spaceId, epoch, newRoomKey());
  const key = state.key ?? (await findRoomKey(userId, spaceId, epoch));
  if (!key) throw new Error('no_room_key');
  const secret = await pairSecret(userId, mine.keyId, theirs.publicKey);
  if (!secret) throw new Error('not_ready');
  const context = { spaceId, epoch, senderKey: mine.keyId, recipientKey: theirs.keyId };
  check(
    await supabase.rpc('put_room_key_wrap', {
      p_space: spaceId,
      p_epoch: epoch,
      p_sender_key: context.senderKey,
      p_recipient_key: context.recipientKey,
      p_wrapped: wrapRoomKey(secret, context, key),
    }),
  );
  if (!state.switched) await switchRoom(spaceId);
  forgetRoomState(spaceId);
}

export async function switchRoom(spaceId: string): Promise<void> {
  check(await supabase.rpc('switch_room', { p_space: spaceId }));
  forgetRoomState(spaceId);
}

/**
 * Someone left: a new key, and what a newcomer may see (the lock question and the Room's name)
 * sealed with it. Older dates and drawings stay under the old key, hidden from a newcomer.
 */
export async function rotateRoomKey(spaceId: string): Promise<void> {
  const state = await roomState(spaceId);
  const space = check(
    await supabase
      .from('spaces')
      .select('room_name_sealed, room_name_epoch')
      .eq('id', spaceId)
      .single(),
  );
  const lock = check(await supabase.rpc('room_lock_state', { p_space: spaceId })) as {
    sealed?: string | null;
    epoch?: number | null;
  };
  // Opened with the old key, before it stops being the current one.
  const name = space?.room_name_sealed
    ? await openRoomRow<object>(spaceId, 'spaces', spaceId, {
        sealed: space.room_name_sealed,
        epoch: space.room_name_epoch,
      })
    : null;
  const question = await openRoomRow<object>(spaceId, 'room_locks', spaceId, lock);

  const epoch = state.epoch + 1;
  const key = newRoomKey();
  await keepRoomKey(state.userId, spaceId, epoch, key);
  check(await supabase.rpc('next_room_epoch', { p_space: spaceId, p_from: state.epoch }));
  forgetRoomState(spaceId);
  // Another call may have made this epoch with another key: what counts is what was kept first.
  const kept = (await roomState(spaceId)).key;
  if (!kept) throw new Error('no_room_key');
  const seal = (table: RoomTable, value: object) =>
    sealRoomValue(kept, { table, spaceId, rowId: spaceId, epoch }, value);
  if (question) {
    check(
      await supabase.rpc('reseal_room_lock', {
        p_space: spaceId,
        p_sealed: seal('room_locks', question),
        p_epoch: epoch,
      }),
    );
  }
  if (name) {
    check(
      await supabase.rpc('set_room_name_sealed', {
        p_space: spaceId,
        p_sealed: seal('spaces', name),
        p_epoch: epoch,
      }),
    );
  }
}

type Old = {
  table: Exclude<
    RoomTable,
    'room_locks' | 'memory_bodies' | 'sit_settings' | 'sit_items' | 'sit_promises'
  >;
  id: string;
  rowId: string;
  value: object;
};

/** Every row of the Room that still holds words. */
async function readable(spaceId: string): Promise<Old[]> {
  const [dates, strokes, statuses, reactions, nicknames, space] = await Promise.all([
    supabase
      .from('special_dates')
      .select('id, title, date, at_time, repeat, direction, icon, reminder_offsets, show_on_home')
      .eq('space_id', spaceId)
      .is('sealed', null),
    supabase
      .from('board_strokes')
      .select('id, color, rgb, tool, size, points')
      .eq('space_id', spaceId)
      .is('sealed', null)
      .is('erased_at', null)
      .limit(1000),
    supabase
      .from('statuses')
      .select('id, client_id, preset_id, emoji, label')
      .eq('space_id', spaceId)
      .is('sealed', null)
      .limit(1000),
    supabase
      .from('reactions')
      .select('id, target_type, target_id, user_id, emoji')
      .eq('space_id', spaceId)
      .not('emoji', 'is', null)
      .limit(1000),
    supabase
      .from('nicknames')
      .select('owner_id, nickname')
      .eq('space_id', spaceId)
      .not('nickname', 'is', null),
    supabase.from('spaces').select('room_name').eq('id', spaceId).single(),
  ]);
  const old: Old[] = [];
  for (const { id, ...value } of check(dates) ?? []) {
    old.push({ table: 'special_dates', id, rowId: id, value });
  }
  for (const { id, ...value } of check(strokes) ?? []) {
    old.push({ table: 'board_strokes', id, rowId: id, value });
  }
  for (const { id, client_id, ...value } of check(statuses) ?? []) {
    old.push({ table: 'statuses', id, rowId: client_id ?? id, value });
  }
  for (const row of check(reactions) ?? []) {
    old.push({
      table: 'reactions',
      id: row.id,
      rowId: reactionRowId(row.target_type, row.target_id, row.user_id),
      value: { emoji: row.emoji },
    });
  }
  for (const { owner_id, nickname } of check(nicknames) ?? []) {
    old.push({ table: 'nicknames', id: owner_id, rowId: owner_id, value: { nickname } });
  }
  const name = check(space)?.room_name;
  if (name) old.push({ table: 'spaces', id: spaceId, rowId: spaceId, value: { name } });
  return old;
}

/** Seals the old rows in place. Safe to repeat; a run cut short is finished by the next. */
export async function sealOldRows(spaceId: string): Promise<number> {
  const state = await roomState(spaceId);
  const { key, epoch } = state;
  if (!state.switched || !state.sealOld || !key || state.keyStale) return 0;
  let done = 0;
  for (const { table, id, rowId, value } of await readable(spaceId)) {
    const changed = check(
      await supabase.rpc('seal_existing', {
        p_space: spaceId,
        p_table: table,
        p_id: id,
        p_sealed: sealRoomValue(key, { table, spaceId, rowId, epoch }, value),
        p_epoch: epoch,
      }),
    );
    if (changed) done += 1;
  }
  return done;
}
