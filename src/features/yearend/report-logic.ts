/** Turning one person's rows into their side of the report. */
import type { YearItem, YearKind } from './types';

export type ReportSide = {
  name: string;
  photos?: { id: string; source: string; month?: number; crown?: number; caption?: string }[];
  letter?: string;
  screenshot?: { source: string; caption?: string };
  predictions?: string[];
  voice?: { source: string; durationMs: number };
  video?: { source: string; durationMs: number };
  song?: { source: string; title: string };
  word?: string;
  quiz?: { id: string; question: string; answer: string }[];
  capsuleSealed?: boolean;
  thanks?: string;
  goal?: string;
  wish?: string;
  lastPhoto?: { source: string; caption?: string };
};

export function partnerYear(
  name: string,
  own: readonly YearItem[],
  uris: Readonly<Record<string, string>>,
): ReportSide {
  const one = (kind: YearKind) => own.find((item) => item.kind === kind);
  const words = (kind: YearKind) => one(kind)?.value?.text;
  const file = (kind: YearKind) => {
    const item = one(kind);
    return item && uris[item.id] ? { item, source: uris[item.id] } : null;
  };
  const chat = file('chat');
  const last = file('last');
  const voice = file('voice');
  const video = file('video');
  const song = file('song');
  const prediction = words('prediction');
  // The top three first, in their order (photos of their own or crowned months), then the rest
  // by month.
  const place = (item: YearItem) => (item.kind === 'top' ? item.slot : item.crown);
  const photos = own
    .filter((item) => (item.kind === 'photo' || item.kind === 'top') && uris[item.id])
    .sort((a, b) => (place(a) ?? 9) - (place(b) ?? 9) || a.slot - b.slot)
    .map((item) => ({
      id: item.id,
      source: uris[item.id],
      month: item.kind === 'photo' ? item.slot : undefined,
      crown: place(item) ?? undefined,
      caption: item.value?.text,
    }));
  return {
    name,
    photos: photos.length ? photos : undefined,
    letter: words('letter'),
    screenshot: chat ? { source: chat.source, caption: chat.item.value?.text } : undefined,
    predictions: prediction ? [prediction] : undefined,
    voice: voice ? { source: voice.source, durationMs: voice.item.value?.ms ?? 0 } : undefined,
    video: video ? { source: video.source, durationMs: video.item.value?.ms ?? 0 } : undefined,
    song: song ? { source: song.source, title: song.item.value?.name ?? '' } : undefined,
    word: words('word'),
    thanks: words('card'),
    goal: words('goal'),
    wish: words('wish'),
    lastPhoto: last ? { source: last.source, caption: last.item.value?.text } : undefined,
  };
}

/** The questions one of them wrote, with the other's answers; unanswered ones are left out. */
export function quizOf(items: readonly YearItem[], mine: boolean) {
  const quiz = items
    .filter((item) => item.kind === 'question' && item.mine === mine)
    .sort((a, b) => a.slot - b.slot)
    .flatMap((question) => {
      const answer = items.find((item) => item.kind === 'answer' && item.refId === question.id);
      return question.value?.text && answer?.value?.text
        ? [{ id: question.id, question: question.value.text, answer: answer.value.text }]
        : [];
    });
  return quiz.length ? quiz : undefined;
}

/** Days since the first "days together" date, counted to the end of that year. */
export function daysTogether(first: string, year: number): number | undefined {
  const days = Math.round((Date.parse(`${year}-12-31`) - Date.parse(first)) / 86_400_000);
  return days > 0 ? days : undefined;
}
