import type { RealtimeChannel } from '@supabase/supabase-js';

import { loadFinishHistory } from '@/features/checkins/api';
import {
  STREAK_WINDOW_DAYS,
  addDays,
  computeStreak,
  lastDays,
  summarizeDay,
} from '@/features/checkins/together';
import { nicknameKey } from '@/features/profile/logic';
import { resolveAvatarUrl } from '@/features/profile/avatar-api';
import { requestReminderSync } from '@/features/reminders/sync';
import { toLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

import { PHOTO_BUCKET, backgroundPhotoPath } from './appearance';
import { resolveAvatarLinks, type AvatarLinkCache } from './avatar-links';
import {
  computeProgress,
  isSpaceType,
  memberDoneToday,
  sortMembers,
  spaceErrorMessage,
} from './logic';
import { statusFromRow, type SpaceStatus } from './status';
import type { SpaceAppearance, SpaceMember, SpaceRow, SpaceSummary, SpaceType } from './types';

// Signed photo links kept between reloads, so a Realtime refresh does not reload every face.
const avatarLinks: AvatarLinkCache = new Map();

/** Every call returns an Arabic `error` instead of throwing, so screens just show it. */
export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: spaceErrorMessage(e as { message?: string }) };
}

/** F5: all writes go through the `create_space` function, never an insert from the client. */
export async function createSpace(name: string, type: SpaceType): Promise<Result<SpaceRow>> {
  try {
    const { data, error } = await supabase.rpc('create_space', {
      p_name: name.trim(),
      p_type: type,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** F7: the server checks the code, the member limit and duplicate membership. */
export async function joinSpace(code: string): Promise<Result<SpaceRow>> {
  try {
    const { data, error } = await supabase.rpc('join_space', { p_code: code });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** F6: owner only. The old code stops working at once. */
export async function renewInviteCode(spaceId: string): Promise<Result<string>> {
  try {
    const { data, error } = await supabase.rpc('renew_invite_code', { p_space: spaceId });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** F16: leave. The database hands the space to the earliest-joined member if I own it. */
export async function leaveSpace(spaceId: string): Promise<Result<null>> {
  try {
    const { error } = await supabase.rpc('leave_space', { p_space: spaceId });
    if (error) return fail(error);
    requestReminderSync(); // drop the reminders of the space I just left
    return { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** F16: owner only. The removed member loses access as soon as the row is gone. */
export async function removeMember(spaceId: string, userId: string): Promise<Result<null>> {
  try {
    const { error } = await supabase.rpc('remove_member', { p_space: spaceId, p_user: userId });
    return error ? fail(error) : { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * F16: owner only. One DELETE on `spaces`; RLS (`spaces_delete_owner`) lets only the owner
 * through and foreign keys remove members, sections, habits and check-ins. Nothing else is
 * touched: accounts, profiles and other spaces stay. The background photo is removed first
 * because the storage policy needs the membership the delete takes away.
 */
export async function deleteSpace(
  spaceId: string,
  photoPath: string | null,
): Promise<Result<null>> {
  try {
    if (photoPath) await removePhoto(photoPath);
    // .select() shows a delete RLS silently ignored (not the owner) as an empty result.
    const { data, error } = await supabase.from('spaces').delete().eq('id', spaceId).select('id');
    if (error) return fail(error);
    if (data.length === 0)
      return { data: null, error: spaceErrorMessage({ message: 'not_owner' }) };
    requestReminderSync(); // drop the reminders of the deleted space
    return { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** F16: the members of a space, owner first. Names are looked up separately (nicknames are private). */
export async function listMembers(spaceId: string): Promise<Result<SpaceMember[]>> {
  try {
    const { data, error } = await supabase
      .from('space_members')
      .select('user_id, role, joined_at')
      .eq('space_id', spaceId);
    if (error) return fail(error);
    const members = data.map((r) => ({ userId: r.user_id, role: r.role, joinedAt: r.joined_at }));
    return { data: sortMembers(members), error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * F8: the spaces I belong to, with member counts and today's progress.
 * RLS already limits every table to my own spaces, so no filter by user is needed.
 */
export async function listSpaces(userId: string): Promise<Result<SpaceSummary[]>> {
  try {
    const { data: rows, error } = await supabase
      .from('spaces')
      .select('id, title, type, max_members, invite_code, owner_id, created_at, background_color')
      .order('created_at', { ascending: true });
    if (error) return fail(error);

    const today = toLocalDateString();
    const [members, habits, checkins] = await Promise.all([
      supabase.from('space_members').select('space_id, user_id, joined_at'),
      supabase.from('habits').select('id, space_id, created_at, days, days_from'),
      supabase.from('checkins').select('habit_id, user_id, completed_at').eq('day', today),
    ]);
    if (members.error) return fail(members.error);
    if (habits.error) return fail(habits.error);
    if (checkins.error) return fail(checkins.error);

    // Streak: past days come from one history query, today from the rows already loaded.
    const history = await loadFinishHistory(
      habits.data.map((h) => h.id),
      addDays(today, -(STREAK_WINDOW_DAYS - 1)),
      today,
    );
    const past = history.error === null ? history.data : [];
    const finishes = [...past, ...checkins.data.map((c) => ({ ...c, day: today }))];
    const days = lastDays(today, STREAK_WINDOW_DAYS);

    // Names for the member avatars (profiles are readable for people I share a space with).
    const ids = [...new Set(members.data.map((m) => m.user_id))];
    const names: Record<string, string> = {};
    // MY nicknames per space: nicknameKey (a person can have one in each space).
    const nicknames: Record<string, string> = {};
    const stored: Record<string, string> = {};
    let photos: Record<string, string> = {};
    if (ids.length > 0) {
      const [profiles, nicks] = await Promise.all([
        supabase.from('profiles').select('id, name, avatar_url').in('id', ids),
        // RLS returns only my own nicknames; they are private to me.
        supabase
          .from('nicknames')
          .select('space_id, target_user_id, nickname')
          .eq('owner_id', userId),
      ]);
      if (profiles.error === null)
        for (const p of profiles.data) {
          names[p.id] = p.name;
          if (p.avatar_url?.trim()) stored[p.id] = p.avatar_url.trim();
        }
      if (nicks.error === null)
        for (const n of nicks.data)
          nicknames[nicknameKey(n.space_id, n.target_user_id)] = n.nickname;
      // #26: a Google link as is, or a signed link for a photo chosen in the app.
      photos = await resolveAvatarLinks(Object.values(stored), resolveAvatarUrl, avatarLinks);
    }

    const summaries: SpaceSummary[] = (rows ?? [])
      .filter((row) => isSpaceType(row.type))
      .map((row) => {
        const spaceMembers = members.data.filter((m) => m.space_id === row.id);
        const spaceHabits = habits.data.filter((h) => h.space_id === row.id);
        return {
          id: row.id,
          title: row.title,
          type: row.type as SpaceType,
          maxMembers: row.max_members,
          memberCount: spaceMembers.length,
          inviteCode: row.invite_code,
          isOwner: row.owner_id === userId,
          progress: computeProgress(spaceHabits, spaceMembers, checkins.data, today),
          color: row.background_color,
          streak: computeStreak(
            days.map((d) => summarizeDay(d, spaceHabits, spaceMembers, finishes)),
          ).streak,
          members: sortMembers(
            spaceMembers.map((m) => ({ userId: m.user_id, role: '', joinedAt: m.joined_at })),
          ).map((m) => ({
            userId: m.userId,
            name: names[m.userId]?.trim() ?? '',
            nickname: nicknames[nicknameKey(row.id, m.userId)]?.trim() ?? '',
            avatarUrl: photos[stored[m.userId] ?? ''] ?? null,
            doneToday: memberDoneToday(spaceHabits, m.userId, checkins.data, today),
          })),
        };
      });
    return { data: summaries, error: null };
  } catch (e) {
    return fail(e);
  }
}

// supabase-js hands back the existing channel for a topic that is still open, and adding
// callbacks to a subscribed channel throws. So every subscription gets its own topic.
let subscriptionCount = 0;

/**
 * Calls `onChange` when anything that changes the list happens: someone joins, leaves or
 * removes me, or a habit or check-in changes. Returns an unsubscribe function.
 * Realtime events are already limited to my spaces by RLS.
 */
export function subscribeToSpaceChanges(onChange: () => void): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`spaces-list-${++subscriptionCount}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'space_members' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'habits' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'checkins' }, onChange)
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

/** Calls `onChange` when someone joins or leaves this one space, or when I am removed from it. */
export function subscribeToMembers(spaceId: string, onChange: () => void): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`space-members-${spaceId}-${++subscriptionCount}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'space_members', filter: `space_id=eq.${spaceId}` },
      onChange,
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

/** F17: title and background of one space (readable by any member through RLS). */
export async function getAppearance(spaceId: string): Promise<Result<SpaceAppearance>> {
  try {
    const { data, error } = await supabase
      .from('spaces')
      .select('title, background_color, background_path, status_text, status_icon, status_tone')
      .eq('id', spaceId)
      .maybeSingle();
    if (error) return fail(error);
    if (!data) return { data: null, error: spaceErrorMessage({ message: 'not_member' }) };
    return {
      data: {
        title: data.title,
        color: data.background_color,
        path: data.background_path,
        status: statusFromRow(data),
      },
      error: null,
    };
  } catch (e) {
    return fail(e);
  }
}

/** Any member may update these columns (column grant + spaces_update policy). */
async function updateSpace(
  spaceId: string,
  changes: {
    title?: string;
    background_color?: string | null;
    background_path?: string | null;
    status_text?: string | null;
    status_icon?: string | null;
    status_tone?: string | null;
  },
): Promise<Result<null>> {
  try {
    // .select() returns the changed rows, so an update RLS silently ignored shows as empty.
    const { data, error } = await supabase
      .from('spaces')
      .update(changes)
      .eq('id', spaceId)
      .select('id');
    if (error) return fail(error);
    if (data.length === 0)
      return { data: null, error: spaceErrorMessage({ message: 'not_member' }) };
    return { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** MA3-32: any member sets the shared status line, or passes null to return to the automatic streak. */
export function setSpaceStatus(spaceId: string, status: SpaceStatus | null): Promise<Result<null>> {
  return updateSpace(spaceId, {
    status_text: status ? status.text.trim() : null,
    status_icon: status ? status.icon : null,
    status_tone: status ? status.tone : null,
  });
}

export function updateTitle(spaceId: string, title: string): Promise<Result<null>> {
  return updateSpace(spaceId, { title: title.trim() });
}

/** A color replaces any photo; the old photo file is deleted. */
export async function setBackgroundColor(
  spaceId: string,
  color: string | null,
  oldPath: string | null,
): Promise<Result<null>> {
  const result = await updateSpace(spaceId, { background_color: color, background_path: null });
  if (result.error === null && oldPath) await removePhoto(oldPath);
  return result;
}

/** F17: upload the (already resized) photo, point the space at it, delete the previous one. */
export async function setBackgroundPhoto(
  spaceId: string,
  bytes: ArrayBuffer,
  oldPath: string | null,
): Promise<Result<string>> {
  try {
    const path = backgroundPhotoPath(spaceId);
    const upload = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg' });
    if (upload.error) return fail(upload.error);
    const saved = await updateSpace(spaceId, { background_color: null, background_path: path });
    if (saved.error !== null) {
      await removePhoto(path);
      return { data: null, error: saved.error };
    }
    if (oldPath) await removePhoto(oldPath);
    return { data: path, error: null };
  } catch (e) {
    return fail(e);
  }
}

async function removePhoto(path: string): Promise<void> {
  try {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
  } catch {
    // An orphan file is harmless; the space already points elsewhere.
  }
}

/** The bucket is private, so members see the photo through a short-lived signed link. */
export async function getPhotoUrl(path: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 3600);
    return error ? null : data.signedUrl;
  } catch {
    return null;
  }
}

/** Calls `onChange` when this space's title or background changes. */
export function subscribeToSpaceRow(spaceId: string, onChange: () => void): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`space-row-${spaceId}-${++subscriptionCount}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'spaces', filter: `id=eq.${spaceId}` },
      onChange,
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
