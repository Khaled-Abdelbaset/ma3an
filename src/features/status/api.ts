import { roomWriter } from '@/features/room/sealed/room-seal';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { statusErrorMessage } from './errors';
import { openStatuses, type StatusValue } from './open';
import type { Status, StatusContent } from './types';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: statusErrorMessage(e as { message?: string }) };
}

/** The newest entry of each partner (expired or not). RLS limits it to my own couple space. */
export async function loadStatuses(spaceId: string): Promise<Result<Status[]>> {
  try {
    const { data, error } = await supabase.rpc('room_statuses', { p_space: spaceId });
    return error ? fail(error) : { data: await openStatuses(data ?? []), error: null };
  } catch (e) {
    return fail(e);
  }
}

export type NewStatus = {
  spaceId: string;
  /** The same id again returns the first entry, so a retry cannot set it twice. */
  clientId: string;
  /** My local calendar day: this entry is that day's mood check-in. */
  day: string;
  content: StatusContent;
  minutes: number | null;
};

export async function saveStatus(input: NewStatus): Promise<Result<Status>> {
  const { content } = input;
  try {
    const writer = await roomWriter(input.spaceId, 'statuses');
    if (writer.mode === 'locked') return { data: null, error: t('keys.roomLocked') };
    if (writer.mode === 'sealed') {
      const value: StatusValue =
        'presetId' in content
          ? { preset_id: content.presetId, emoji: null, label: null }
          : { preset_id: null, emoji: content.emoji, label: content.label };
      const { data, error } = await supabase.rpc('set_status_sealed', {
        p_space: input.spaceId,
        p_client_id: input.clientId,
        p_day: input.day,
        p_sealed: writer.seal(input.clientId, value),
        p_epoch: writer.epoch,
        ...(input.minutes === null ? {} : { p_minutes: input.minutes }),
      });
      return error ? fail(error) : { data: { ...data, ...value }, error: null };
    }
    const { data, error } = await supabase.rpc('set_status', {
      p_space: input.spaceId,
      p_client_id: input.clientId,
      p_day: input.day,
      ...('presetId' in content
        ? { p_preset: content.presetId }
        : { p_emoji: content.emoji, p_label: content.label }),
      ...(input.minutes === null ? {} : { p_minutes: input.minutes }),
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function clearStatus(spaceId: string): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('clear_status', { p_space: spaceId });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}
