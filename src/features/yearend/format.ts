import type { IconName } from '@/components/ui';
import { getLanguage } from '@/i18n/core';
import { t, type MessageKey } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { timeLeft } from './logic';

import type { YearKind } from './types';

export const KIND_ICON: Record<YearKind, IconName> = {
  photo: 'image-multiple-outline',
  top: 'crown-outline',
  letter: 'email-heart-outline',
  chat: 'message-image-outline',
  prediction: 'crystal-ball',
  voice: 'microphone-outline',
  video: 'video-outline',
  song: 'music-note-outline',
  word: 'format-quote-close',
  question: 'comment-question-outline',
  answer: 'comment-check-outline',
  capsule: 'timer-sand',
  card: 'hand-heart-outline',
  goal: 'flag-outline',
  wish: 'star-shooting-outline',
  last: 'camera-outline',
};

export const kindTitle = (kind: YearKind) => `year.kind.${kind}` as MessageKey;
export const kindHint = (kind: YearKind) => `year.hint.${kind}` as MessageKey;

/** The month's name in the app's language, 1 to 12. */
export const monthName = (month: number) =>
  new Date(2000, month - 1, 1).toLocaleDateString(getLanguage() === 'ar' ? 'ar-EG' : 'en-GB', {
    month: 'long',
  });

/** "3 days left", or hours and minutes on the last day. */
export function timeLeftText(untilMs: number, nowMs: number): string {
  const { days, hours, minutes } = timeLeft(untilMs, nowMs);
  return days > 0
    ? t('year.hub.left.days', { count: days })
    : t('year.hub.left.hours', { hours: formatNumber(hours), minutes: formatNumber(minutes) });
}
