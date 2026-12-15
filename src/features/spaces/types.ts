import type { Tables } from '@/types/database';

export type SpaceType = 'personal' | 'couple' | 'group';

export type SpaceRow = Tables<'spaces'>;

/** A space as the list shows it: the row, who is in it, and today's progress. */
export type SpaceSummary = {
  id: string;
  title: string;
  type: SpaceType;
  maxMembers: number;
  memberCount: number;
  /** Only the owner can read or renew it; null for a personal space. */
  inviteCode: string | null;
  isOwner: boolean;
  /** Habits finished by every member today, out of all habits in the space. */
  progress: { done: number; total: number };
};
