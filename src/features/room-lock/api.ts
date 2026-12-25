import { lockProof, newRoomKey } from '@/features/crypto/room-key';
import {
  forgetRoomState,
  openRoomRow,
  roomState,
  roomWriter,
} from '@/features/room/sealed/room-seal';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { lockErrorMessage } from './errors';
import {
  parseLockState,
  parseTryResult,
  answerText,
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

/** What the question row holds once sealed. The secret turns a date into the server's proof. */
type LockValue = { question: string; secret: string };

/** The server's answer, with a sealed question opened when this phone can. */
async function readLock(spaceId: string) {
  const { data, error } = await supabase.rpc('room_lock_state', { p_space: spaceId });
  if (error) return { error };
  const raw = (data ?? {}) as Record<string, unknown>;
  const value =
    typeof raw.sealed === 'string'
      ? await openRoomRow<LockValue>(spaceId, 'room_locks', spaceId, {
          sealed: raw.sealed,
          epoch: Number(raw.epoch),
        })
      : null;
  return { error: null, raw, value };
}

export async function getLockState(spaceId: string): Promise<Result<LockState>> {
  try {
    const lock = await readLock(spaceId);
    if (lock.error) return fail(lock.error);
    const state = parseLockState(
      lock.value ? { ...lock.raw, question: lock.value.question } : lock.raw,
    );
    return { data: state, error: null };
  } catch (e) {
    return fail(e);
  }
}

const roomLocked = () => ({ data: null, error: t('keys.roomLocked'), code: 'room_locked' });

export async function checkLock(spaceId: string, answer: Answer): Promise<Result<TryResult>> {
  const byDate = { p_date: answer.date, ...(answer.time ? { p_time: answer.time } : {}) };
  try {
    const lock = await readLock(spaceId);
    if (lock.error) return fail(lock.error);
    const { raw, value } = lock;
    let response;
    if (raw.uses_proof) {
      if (!value) return roomLocked();
      response = await supabase.rpc('check_room_lock_sealed', {
        p_space: spaceId,
        p_proof: lockProof(value.secret, spaceId, answerText(answer, raw.has_time === true)),
      });
    } else {
      // An old lock in a switched Room: this right answer turns it into one that never sends
      // the date again.
      const writer = await roomWriter(spaceId, 'room_locks');
      if (writer.mode === 'sealed' && typeof raw.question === 'string') {
        const secret = newRoomKey();
        response = await supabase.rpc('upgrade_room_lock', {
          ...byDate,
          p_time: answer.time ?? (null as unknown as string),
          p_space: spaceId,
          p_sealed: writer.seal(spaceId, { question: raw.question, secret }),
          p_epoch: writer.epoch,
          p_proof: lockProof(secret, spaceId, answerText(answer, raw.has_time === true)),
        });
      } else {
        response = await supabase.rpc('check_room_lock', { p_space: spaceId, ...byDate });
      }
    }
    const { data, error } = response;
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
    const writer = await roomWriter(spaceId, 'room_locks');
    if (writer.mode === 'locked') return roomLocked();
    if (writer.mode === 'sealed') {
      const lock = await readLock(spaceId);
      if (lock.error) return fail(lock.error);
      let before = {};
      if (current && lock.raw.uses_proof) {
        if (!lock.value) return roomLocked();
        const text = answerText(current, lock.raw.has_time === true);
        before = { p_current_proof: lockProof(lock.value.secret, spaceId, text) };
      } else if (current) {
        before = {
          p_current_date: current.date,
          ...(current.time ? { p_current_time: current.time } : {}),
        };
      }
      const secret = newRoomKey();
      const { data, error } = await supabase.rpc('set_room_lock_sealed', {
        p_space: spaceId,
        p_sealed: writer.seal(spaceId, { question: question.trim(), secret }),
        p_epoch: writer.epoch,
        p_has_time: !!next.time,
        p_proof: lockProof(secret, spaceId, answerText(next, !!next.time)),
        ...before,
      });
      forgetRoomState(spaceId);
      return error ? fail(error) : { data: parseTryResult(data), error: null };
    }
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
    const writer = await roomWriter(spaceId, 'room_locks');
    if (writer.mode === 'locked') return roomLocked();
    if (writer.mode === 'sealed') {
      const secret = newRoomKey();
      const { error } = await supabase.rpc('reset_partner_room_lock_sealed', {
        p_space: spaceId,
        p_sealed: writer.seal(spaceId, { question: question.trim(), secret }),
        p_epoch: writer.epoch,
        p_has_time: !!next.time,
        p_proof: lockProof(secret, spaceId, answerText(next, !!next.time)),
      });
      return error ? fail(error) : { data: null, error: null };
    }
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
