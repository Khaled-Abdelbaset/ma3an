/** The couple's monthly sit-down (docs/SIT_DOWN_PLAN.md), as the screens see it. */
import type { SealedFile } from '@/features/crypto/envelope';

export const CATEGORIES = ['good', 'bothered', 'change', 'add', 'moment'] as const;
export type Category = (typeof CATEGORIES)[number];

export const FACES = ['lovely', 'good', 'fine', 'tired', 'upset'] as const;
export type Face = (typeof FACES)[number];

export type Slot = 'note' | 'face' | 'thanks' | 'letter' | 'selfie';
export type MediaKind = 'photo' | 'voice';

/** What is sealed. The server never sees any of it. */
export type ItemValue = {
  category?: Category;
  text?: string;
  face?: Face;
  file?: SealedFile;
};

export type SitItem = {
  id: string;
  cycleId: string;
  authorId: string;
  mine: boolean;
  slot: Slot;
  day: string; // YYYY-MM-DD, the writer's local day
  shared: boolean;
  shownAt: string | null;
  laterAt: string | null;
  settledAt: string | null;
  createdAt: string;
  mediaKind: MediaKind | null;
  /** Null when this phone cannot open it. */
  value: ItemValue | null;
};

export type SitCycle = {
  id: string;
  dueDay: string;
  plannedDay: string;
  movedBy: string | null;
  startedAt: string | null;
  startedBy: string | null;
  endedAt: string | null;
  turn: string | null;
  cardId: string | null;
  doneUsers: string[];
  rev: number;
  createdAt: string;
};

export type SitPromise = {
  id: string;
  cycleId: string;
  itemId: string | null;
  /** Null: both of them. */
  ownerId: string | null;
  text: string | null;
  doneAt: string | null;
  createdAt: string;
};

export type SitSettings = { dayOfMonth: number; title: string | null };

export type SitDown = {
  userId: string;
  settings: SitSettings | null;
  /** The open month; null before the setup. */
  cycle: SitCycle | null;
  /** The sit-down before this one, for its promises and letters. */
  previous: SitCycle | null;
  /** What this phone may read of the open month. */
  items: SitItem[];
  /** The last sit-down's letter lines, once they have opened. */
  letters: SitItem[];
  /** The last sit-down's promises, and older ones still open. */
  promises: SitPromise[];
};
