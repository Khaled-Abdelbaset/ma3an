import type { Tables } from '@/types/database';

import type { SpaceStatus } from './status';

export type SpaceType = 'personal' | 'couple' | 'group';

/** Without the Room-only key columns: the functions that make or join a space predate them. */
export type SpaceRow = Omit<
  Tables<'spaces'>,
  | 'sealed_from'
  | 'key_epoch'
  | 'key_stale'
  | 'seal_old_ok'
  | 'room_name_sealed'
  | 'room_name_epoch'
  | 'chat_theme'
>;

/** A space as the list shows it: the row, who is in it, and today's progress. */
export type SpaceSummary = {
  id: string;
  title: string;
  type: SpaceType;
  maxMembers: number;
  memberCount: number;
  /** Null for a personal space. Only the owner can renew it. */
  inviteCode: string | null;
  isOwner: boolean;
  /** Habits finished by every member today, out of all habits in the space. */
  progress: { done: number; total: number };
  /** Space background color (hex) or null. */
  color: string | null;
  /** Days in a row (ending today or yesterday) with everything done together. */
  streak: number;
  /**
   * Members in join order. `name` is empty when the profile could not be read; `nickname` is
   * MY private nickname for that person ('' when none); `doneToday` counts the habits due today
   * that this member finished; `avatarUrl` is a link the Avatar can draw, or null for initials.
   */
  members: {
    userId: string;
    name: string;
    nickname: string;
    avatarUrl: string | null;
    doneToday: number;
  }[];
};

/** One row of a space's member list. */
export type SpaceMember = { userId: string; role: string; joinedAt: string };

/** F17: what a space looks like; `path` is a Storage path in the private bucket. */
export type SpaceAppearance = {
  title: string;
  color: string | null;
  path: string | null;
  /** MA3-32: the custom status line, or null for the automatic streak text. */
  status: SpaceStatus | null;
};
