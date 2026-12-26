/** The contract between the Memory Tree's data and its screens (docs/MEMORIES.md). */
export type MemoryKind = 'moment' | 'date' | 'trip' | 'visit' | 'anniversary' | 'letter';

export type Memory = {
  id: string;
  kind: MemoryKind;
  /** `YYYY-MM-DD`; for a letter, the day it opens. */
  day: string;
  /** `HH:MM` on a 24-hour clock, when its maker gave one. A letter has none. */
  time: string | null;
  /** Null while a letter is locked for this person. */
  title: string | null;
  note: string | null;
  /** A local, decrypted file. */
  photoUri: string | null;
  authorId: string;
  mine: boolean;
  /** A letter the partner cannot open yet. */
  locked: boolean;
  createdAt: string;
};

export type NewMemory = {
  kind: MemoryKind;
  day: string;
  /** `HH:MM`; in `update`, leaving it out takes the time off. */
  time?: string;
  title: string;
  note?: string;
  /** In `update`, leaving it out keeps the photo the memory has. */
  photo?: { uri: string; width: number; height: number };
  /** `update` only: take the photo off. */
  removePhoto?: boolean;
};

export type MemoriesData = {
  /** Newest day first. */
  memories: Memory[];
  loading: boolean;
  error: string | null;
  add(input: NewMemory): Promise<boolean>;
  update(id: string, input: NewMemory): Promise<boolean>;
  remove(id: string): Promise<boolean>;
  reload(): void;
};
