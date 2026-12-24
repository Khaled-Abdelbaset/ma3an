import type { IconName } from '@/components/ui';
import type { ThemeColor } from '@/constants/theme';
import type { MessageKey } from '@/i18n';

/** Waiting or paused before it goes; sent, delivered or opened once it has. */
export type CardStatus = 'waiting' | 'paused' | 'sent' | 'delivered' | 'seen';

type Look = { icon: IconName; label: MessageKey; color: ThemeColor; fill: ThemeColor };

/** Amber while it waits, blue once sent, purple delivered, green opened; paused stays quiet. */
export const STATUS_LOOKS: Record<CardStatus, Look> = {
  waiting: {
    icon: 'clock-outline',
    label: 'later.status.waiting',
    color: 'warning',
    fill: 'warningSoft',
  },
  paused: {
    icon: 'pause',
    label: 'later.paused',
    color: 'textSecondary',
    fill: 'surfaceSoft',
  },
  sent: { icon: 'check', label: 'later.status.sent', color: 'personal', fill: 'personalSoft' },
  delivered: {
    icon: 'check-all',
    label: 'later.status.delivered',
    color: 'lilac',
    fill: 'lilacSoft',
  },
  seen: {
    icon: 'email-open-heart-outline',
    label: 'later.status.seen',
    color: 'success',
    fill: 'successSoft',
  },
};
