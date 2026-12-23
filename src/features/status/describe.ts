import type { MessageKey } from '@/i18n';

import { presetOf, splitCustomMessage } from './logic';

export type Described = { emoji: string; label: string };

type Translate = (key: MessageKey) => string;

/** The emoji and words of a status, in the reader's language. */
export function describeStatus(
  status: { preset_id: string | null; emoji: string | null; label: string | null },
  t: Translate,
): Described {
  if (status.preset_id === null) return { emoji: status.emoji ?? '', label: status.label ?? '' };
  const preset = presetOf(status.preset_id);
  // A preset added by a newer version of the app.
  if (!preset) return { emoji: '💬', label: t('room.unsupported') };
  return { emoji: preset.emoji, label: t(`mood.preset.${preset.id}`) };
}

/** The same for a status sticker message: a preset id, or the custom text. */
export function describeStatusMessage(
  message: { presetId: string | null; body: string | null },
  t: Translate,
): Described {
  if (message.presetId !== null) {
    return describeStatus({ preset_id: message.presetId, emoji: null, label: null }, t);
  }
  return splitCustomMessage(message.body ?? '');
}
