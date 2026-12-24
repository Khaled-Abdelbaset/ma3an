import type { Answer } from '@/features/room-lock/logic';
import { spaceErrorMessage } from '@/features/spaces/logic';
import { supabase } from '@/lib/supabase';

import { roomFromRow, type MyRoom } from './my-room';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: spaceErrorMessage(e as { message?: string }) };
}

/** The one Room I am in, or null. RLS lists only my own spaces. */
export async function loadMyRoom(userId: string): Promise<Result<MyRoom | null>> {
  try {
    const { data, error } = await supabase
      .from('spaces')
      .select('id, title, room_name, invite_code, owner_id, space_members(user_id)')
      .eq('type', 'room')
      .limit(1)
      .maybeSingle();
    if (error) return fail(error);
    return { data: data ? roomFromRow(data, userId) : null, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** A Room is made with its question and answer in one step, or not at all. */
export async function createRoom(question: string, answer: Answer): Promise<Result<string>> {
  try {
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
