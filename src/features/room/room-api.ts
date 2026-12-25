import { checkDeviceKey, keepRoomKey } from '@/features/crypto/keys';
import { lockProof, newRoomKey, sealRoomValue } from '@/features/crypto/room-key';
import { answerText, type Answer } from '@/features/room-lock/logic';
import { spaceErrorMessage } from '@/features/spaces/logic';
import { supabase } from '@/lib/supabase';

import { roomFromRow, type MyRoom } from './my-room';
import { newClientId } from './logic';
import { openRoomRow } from './sealed/room-seal';
import { currentUserId } from './sealed/sealing';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: spaceErrorMessage(e as { message?: string }) };
}

/** The one Room I am in, or null. RLS lists only my own spaces. */
export async function loadMyRoom(userId: string): Promise<Result<MyRoom | null>> {
  try {
    const { data, error } = await supabase
      .from('spaces')
      .select(
        'id, title, room_name, room_name_sealed, room_name_epoch, invite_code, owner_id, space_members(user_id)',
      )
      .eq('type', 'room')
      .limit(1)
      .maybeSingle();
    if (error) return fail(error);
    if (!data) return { data: null, error: null };
    const named = data.room_name_sealed
      ? await openRoomRow<{ name: string }>(data.id, 'spaces', data.id, {
          sealed: data.room_name_sealed,
          epoch: data.room_name_epoch,
        })
      : null;
    const row = named ? { ...data, room_name: named.name } : data;
    return { data: roomFromRow(row, userId), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** A Room is made with its question and answer in one step, or not at all. */
export async function createRoom(question: string, answer: Answer): Promise<Result<string>> {
  try {
    const userId = await currentUserId();
    // With a published phone key the Room is sealed from the start.
    if ((await checkDeviceKey(userId)).state === 'ready') {
      const spaceId = newClientId();
      const key = newRoomKey();
      const secret = newRoomKey();
      // Kept first: a Room whose key was lost could never show its own question.
      await keepRoomKey(userId, spaceId, 1, key);
      const sealed = sealRoomValue(
        key,
        { table: 'room_locks', spaceId, rowId: spaceId, epoch: 1 },
        { question: question.trim(), secret },
      );
      const { data, error } = await supabase.rpc('create_room_sealed', {
        p_space: spaceId,
        p_sealed: sealed,
        p_has_time: !!answer.time,
        p_proof: lockProof(secret, spaceId, answerText(answer, !!answer.time)),
      });
      return error ? fail(error) : { data: data.id, error: null };
    }
    const { data, error } = await supabase.rpc('create_room', {
      p_question: question,
      p_date: answer.date,
      ...(answer.time ? { p_time: answer.time } : {}),
    });
    return error ? fail(error) : { data: data.id, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function joinRoom(code: string): Promise<Result<string>> {
  try {
    const { data, error } = await supabase.rpc('join_room', { p_code: code });
    return error ? fail(error) : { data: data.id, error: null };
  } catch (e) {
    return fail(e);
  }
}
