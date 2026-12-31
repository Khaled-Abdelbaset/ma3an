/** MA3-322: which scenes a report has, in order, and how long each stays when it plays itself. */
import type { PartnerYear, Side, YearPhoto, YearReport } from './types';

export type Step =
  | { kind: 'cover' | 'song' | 'word' | 'quiz' | 'capsule' | 'goal' }
  | { kind: 'numbers' | 'predictions' | 'end' }
  | { kind: 'photos' | 'letter' | 'screenshot' | 'voice' | 'video' | 'thanks'; from: Side };

export type StepKind = Step['kind'];

/** The partner's gift comes before my own. */
export const SIDES: readonly Side[] = ['partner', 'me'];

const filled = (text: string | undefined) => !!text?.trim();

export function buildSteps(report: YearReport): Step[] {
  const both = SIDES.map((side) => report[side]);
  const any = (has: (p: PartnerYear) => boolean) => both.some(has);
  const each = (
    kind: 'photos' | 'letter' | 'screenshot' | 'voice' | 'video' | 'thanks',
    has: (p: PartnerYear) => boolean,
  ): Step[] => SIDES.filter((side) => has(report[side])).map((from) => ({ kind, from }));
  const one = (kind: Exclude<Step, { from: Side }>['kind'], show: boolean): Step[] =>
    show ? [{ kind }] : [];
  const n = report.numbers;

  return [
    { kind: 'cover' },
    ...each('photos', (p) => !!p.photos?.length),
    ...each('letter', (p) => filled(p.letter)),
    ...each('screenshot', (p) => !!p.screenshot),
    ...each('voice', (p) => !!p.voice),
    ...each('video', (p) => !!p.video),
    ...one(
      'song',
      any((p) => !!p.song),
    ),
    ...one(
      'word',
      any((p) => filled(p.word)),
    ),
    ...one(
      'quiz',
      any((p) => !!p.quiz?.length),
    ),
    ...one('capsule', any((p) => !!p.capsuleSealed) || !!report.openedCapsules?.length),
    ...each('thanks', (p) => filled(p.thanks)),
    ...one(
      'goal',
      any((p) => filled(p.goal)),
    ),
    ...one(
      'numbers',
      !!n && (!!n.daysTogether || !!n.messages || !!n.memories || !!n.voiceNotes || !!n.lovedDay),
    ),
    ...one(
      'predictions',
      any((p) => !!p.predictions?.length),
    ),
    { kind: 'end' },
  ];
}

export const PHOTO_MS = 2600;
const BASE_MS = 7000;
/** Time for the envelope to open before the reading starts. */
const ENVELOPE_MS = 3600;
const READ_MS_PER_CHAR = 65;

/** Long enough to read all of it, however long it is. */
const reading = (...texts: (string | undefined)[]) =>
  BASE_MS + texts.join('').length * READ_MS_PER_CHAR;

/** How long one photo stays: longer when it has words under it. */
export const photoDuration = (photo: YearPhoto) =>
  PHOTO_MS + (photo.caption?.trim().length ?? 0) * READ_MS_PER_CHAR;

const photosDuration = (photos: readonly YearPhoto[] = []) =>
  photos.reduce((sum, photo) => sum + photoDuration(photo), 0);

/** The part of its time that a page waits at the top, and is back at rest at the bottom. */
const SCROLL_FROM = 0.15;
const SCROLL_TO = 0.92;

/**
 * How far down a page too tall for the screen should be, 0 to 1, when `played` (0 to 1) of its
 * time is over. In the photos each one is a page of its own.
 */
export function scrollShare(step: Step, report: YearReport, played: number): number {
  let share = played;
  if (step.kind === 'photos') {
    let left = played * stepDuration(step, report);
    for (const photo of report[step.from].photos ?? []) {
      const ms = photoDuration(photo);
      share = Math.min(1, left / ms);
      if (left < ms) break;
      left -= ms;
    }
  }
  return Math.min(1, Math.max(0, (share - SCROLL_FROM) / (SCROLL_TO - SCROLL_FROM)));
}

/** How long a step stays on screen in play-by-itself mode, in ms. */
export function stepDuration(step: Step, report: YearReport): number {
  switch (step.kind) {
    case 'photos':
      return Math.max(BASE_MS, photosDuration(report[step.from].photos));
    case 'letter':
      return ENVELOPE_MS + reading(report[step.from].letter);
    case 'screenshot':
      return reading(report[step.from].screenshot?.caption);
    case 'voice':
      return (report[step.from].voice?.durationMs ?? 0) + 3000;
    case 'video':
      return (report[step.from].video?.durationMs ?? 0) + 3000;
    case 'thanks':
      return reading(report[step.from].thanks);
    case 'goal':
      return reading(report.partner.goal, report.me.goal);
    case 'capsule':
      return reading(...(report.openedCapsules ?? []).map((capsule) => capsule.text));
    case 'quiz':
      return reading(
        ...SIDES.flatMap((s) => (report[s].quiz ?? []).flatMap((q) => [q.question, q.answer])),
      );
    case 'predictions':
      return reading(...SIDES.flatMap((s) => report[s].predictions ?? []));
    default:
      return BASE_MS;
  }
}

/** The song that plays underneath: the partner's, else mine. */
export function underSong(report: YearReport) {
  return report.partner.song ?? report.me.song;
}
