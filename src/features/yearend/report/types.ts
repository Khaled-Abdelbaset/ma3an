/**
 * MA3-322, the year-end report: everything it shows, already decrypted, for both partners.
 * Every item is optional; a missing one is simply not a step in the report.
 */

/** A file on the phone (uri) or a bundled picture or sound (`require`). */
export type Media = string | number;

export type YearPhoto = {
  id: string;
  source: Media;
  /** 1 to 12, when the photo stands for a month. */
  month?: number;
  /** Its place in the top three, 1 to 3. */
  crown?: number;
  caption?: string;
};

/** One thing the partner answered. The question was written by the other person. */
export type QuizItem = { id: string; question: string; answer: string };

export type PartnerYear = {
  name: string;
  photos?: YearPhoto[];
  letter?: string;
  screenshot?: { source: Media; caption?: string };
  /** Lovely things this person predicts for the other in the new year. */
  predictions?: string[];
  voice?: { source: Media; durationMs: number };
  video?: { source: Media; poster?: Media; durationMs: number };
  song?: { source: Media; title: string };
  word?: string;
  /** Questions this person wrote, with the other's answers. */
  quiz?: QuizItem[];
  /** True when this person sealed a capsule for next year. Its words stay closed. */
  capsuleSealed?: boolean;
  thanks?: string;
  goal?: string;
  /** Sealed until midnight. */
  wish?: string;
  /** The photo of the two of them, taken when the report ended. */
  lastPhoto?: { source: Media; caption?: string };
};

export type YearNumbers = {
  daysTogether?: number;
  messages?: number;
  memories?: number;
  voiceNotes?: number;
  /** `date` is the local day, YYYY-MM-DD. */
  lovedDay?: { date: string; note?: string };
};

export type YearReport = {
  year: number;
  me: PartnerYear;
  partner: PartnerYear;
  numbers?: YearNumbers;
  /** Capsules sealed last year, opened now. */
  openedCapsules?: { from: Side; text: string }[];
};

export type Side = 'me' | 'partner';

/** A year on the keepsake shelf. */
export type ShelfYear = { year: number; open: boolean; cover?: Media };
