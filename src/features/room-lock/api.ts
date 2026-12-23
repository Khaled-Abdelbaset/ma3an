import { supabase } from '@/lib/supabase';

import { lockErrorMessage } from './errors';
import {
  parseLockState,
  parseTryResult,
  type Answer,
  type LockState,
  type TryResult,
} from './logic';

/** `code` is the database's error text, for the one caller that needs to tell errors apart. */
export type Result<T> = { data: T; error: null } | { data: null; error: string; code: string };

function fail(e: unknown): { data: null; error: string; code: string } {
  const error = e as { message?: string };
  return { data: null, error: lockErrorMessage(error), code: error?.message ?? '' };
}

export async function getLockState(spaceId: string): Promise<Result<LockState>> {
  try {
    const { data, error } = await supabase.rpc('room_lock_state', { p_space: spaceId });
    return error ? fail(error) : { data: parseLockState(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function checkLock(spaceId: string, answer: Answer): Promise<Result<TryResult>> {
  try {
    const { data, error } = await supabase.rpc('check_room_lock', {
      p_space: spaceId,
      p_date: answer.date,
      ...(answer.time ? { p_time: answer.time } : {}),
    });
    return error ? fail(error) : { data: parseTryResult(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** `current` is the answer being replaced; null for the first lock. */
export async function setLock(
  spaceId: string,
  question: string,
  next: Answer,
  current: Answer | null,
): Promise<Result<TryResult>> {
  try {
    const { data, error } = await supabase.rpc('set_room_lock', {
      p_space: spaceId,
      p_question: question.trim(),
      p_date: next.date,
      ...(next.time ? { p_time: next.time } : {}),
      ...(current ? { p_current_date: current.date } : {}),
      ...(current?.time ? { p_current_time: current.time } : {}),
    });
    return error ? fail(error) : { data: parseTryResult(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function requestLockReset(spaceId: string): Promise<Result<null>> {
  try {
    const { error } = await supabase.rpc('request_room_lock_reset', { p_space: spaceId });
    return error ? fail(error) : { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The partner forgot: I give the Room a new question and answer. */
export async function resetPartnerLock(
  spaceId: string,
  question: string,
  next: Answer,
): Promise<Result<null>> {
  try {
    const { error } = await supabase.rpc('reset_partner_room_lock', {
      p_space: spaceId,
      p_question: question.trim(),
      p_date: next.date,
      ...(next.time ? { p_time: next.time } : {}),
    });
    return error ? fail(error) : { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}
