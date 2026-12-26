import type { laterLetterAr } from './later-letter.ar';

/** V6-10: a scheduled message opened as a letter. */
export const laterLetterEn: Record<keyof typeof laterLetterAr, string> = {
  'later.letter.from': 'A note from {name}',
  'later.letter.to': 'Your note to {name}',
  'later.letter.open': 'Open the message',
};
