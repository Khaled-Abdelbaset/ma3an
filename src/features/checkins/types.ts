import type { Tables } from '@/types/database';

export type CheckinRow = Tables<'checkins'>;
export type HabitRow = Tables<'habits'>;
export type SectionRow = Tables<'sections'>;
export type MemberRow = Pick<Tables<'space_members'>, 'user_id' | 'joined_at' | 'role'>;

/** Everything the Today screen shows, loaded for one space and one local day. */
export type TodayData = {
  sections: SectionRow[];
  habits: HabitRow[];
  members: MemberRow[];
  /** Only today's rows for this space's habits, from every member. */
  checkins: CheckinRow[];
};

export type Result<T> = { data: T; error: null } | { data: null; error: string };
