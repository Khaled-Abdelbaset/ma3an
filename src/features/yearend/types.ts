import type { SealedFile } from '@/features/crypto/envelope';

export const KINDS = [
  'photo',
  'top',
  'letter',
  'chat',
  'prediction',
  'voice',
  'video',
  'song',
  'word',
  'question',
  'answer',
  'capsule',
  'card',
  'goal',
  'wish',
  /** The photo they take together when the report ends. */
  'last',
] as const;
export type YearKind = (typeof KINDS)[number];

export type FileKind = 'image' | 'audio' | 'video';

/** One year of the Room. The instants are the server's, the same on both phones. */
export type YearWindow = {
  year: number;
  timeZone: string;
  /** Adding opens, ISO. */
  opensAt: string;
  /** 11 PM on 31 December: adding closes, each sees the other's. */
  revealAt: string;
  /** 1 January 00:00: the midnight surprise and the sealed wishes. */
  midnightAt: string;
  /** Who sealed a time capsule that year; empty until the reveal. */
  capsuleAuthors: string[];
};

/** What is sealed. */
export type ItemValue = {
  /** The words: a letter, a prediction, a question, an answer, a photo's or chat's caption. */
  text?: string;
  /** A song's name. */
  name?: string;
  /** A recording's or video's length. */
  ms?: number;
  file?: SealedFile;
  /** The file's extension, so the phone's copy plays. */
  ext?: string;
};

export type YearItem = {
  id: string;
  year: number;
  authorId: string;
  mine: boolean;
  kind: YearKind;
  /** The month of a photo, a top photo's place, the number of a question and its answer, else 0. */
  slot: number;
  /** A photo's place in its author's top three. */
  crown: number | null;
  /** An answer's question. */
  refId: string | null;
  /** Null when this phone cannot open it. */
  value: ItemValue | null;
  createdAt: string;
};

export type YearEnd = {
  userId: string;
  /** Server time minus the phone's, in milliseconds: a wrong phone clock changes nothing. */
  clockOffset: number;
  /** Newest first. */
  years: YearWindow[];
};

/** Something picked from the phone, on its way in. */
export type PickedFile = {
  uri: string;
  ext: string;
  width?: number;
  height?: number;
  ms?: number;
  name?: string;
};

export type NewYearItem = {
  year: number;
  kind: YearKind;
  slot: number;
  refId?: string | null;
  text?: string;
  /** A new file. Left out, the item keeps the one it has. */
  picked?: PickedFile;
};
