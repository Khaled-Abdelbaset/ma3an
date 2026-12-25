/** The pure rules of the Memory Tree's data (docs/MEMORIES.md). */
import type { SealedFile } from '@/features/crypto/envelope';

import type { Memory, NewMemory } from './types';

export const MEMORY_BUCKET = 'room-memories';
export const MEMORY_TITLE_MAX = 80;
export const MEMORY_NOTE_MAX = 3000;
/** A letter's words travel in `note`. */
export const MEMORY_LETTER_MAX = 4000;

/** What a memory's sealed value holds. */
export type MemoryValue = { title: string; note: string | null; photo: SealedFile | null };

/** A memory in the phone's copy: its photo by the file's name there, not by where it is. */
export type KeptMemory = Omit<Memory, 'photoUri'> & { photo: string | null };

export const memoryKey = (id: string) => `memory:${id}`;

/** Where the encrypted file is on the server. */
export const serverPhoto = (spaceId: string, photoId: string) => `${spaceId}/${photoId}.bin`;

/** The name of the opened photo in the phone's copy. */
export const localPhoto = (spaceId: string, photoId: string) =>
  `${MEMORY_BUCKET}/${spaceId}/${photoId}.jpg`;

/** What the server would refuse, or keep as something else, is refused here. */
export function validInput(input: NewMemory): boolean {
  const title = input.title.trim();
  return (
    title.length >= 1 &&
    title.length <= MEMORY_TITLE_MAX &&
    (input.note?.trim().length ?? 0) <=
      (input.kind === 'letter' ? MEMORY_LETTER_MAX : MEMORY_NOTE_MAX) &&
    /^(19|20)\d{2}-\d{2}-\d{2}$/.test(input.day)
  );
}

/** A letter opens at the start of its day on the writer's phone; the server's clock decides. */
export function opensAt(input: Pick<NewMemory, 'kind' | 'day'>): string | undefined {
  if (input.kind !== 'letter') return undefined;
  const [year, month, day] = input.day.split('-').map(Number);
  return new Date(year, month - 1, day).toISOString();
}

/** Newest day first, then the newest made. */
export function sortMemories<T extends Pick<Memory, 'day' | 'createdAt'>>(memories: T[]): T[] {
  return [...memories].sort(
    (a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt),
  );
}
