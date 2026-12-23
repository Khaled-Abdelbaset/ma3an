import type { Database } from '@/types/database';

/** One entry of a couple's status log. The newest unexpired one of a person is their status. */
export type Status = Database['public']['Tables']['statuses']['Row'];

export type ExpiryChoice = 'none' | 'hour' | 'fourHours' | 'today';

/** What the picker sends: a preset, or an emoji with a few words. */
export type StatusContent = { presetId: string } | { emoji: string; label: string };
