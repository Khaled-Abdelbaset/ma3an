import type { replyAr } from './reply.ar';

/** MA3-11 (SM5): reply and pin. */
export const replyEn: Record<keyof typeof replyAr, string> = {
  'reply.action': 'Reply',
  'reply.cancel': 'Cancel reply',
  'reply.you': 'You',
  'reply.message': 'Message',
  'reply.sticker': 'Sticker: {name}',
  'reply.unavailable': 'Message not available',
  'reply.a11yQuote': 'Reply to {name}: {text}',
  'reply.pin': 'Keep this one',
  'reply.unpin': 'Unpin',
  'reply.pinnedTitle': 'Pinned messages',
  'reply.pinnedCount': 'Pinned: {count}',
  'reply.noPinsTitle': 'No pinned messages',
  'reply.noPinsMessage': 'Press and hold a message, then choose “Pin”.',
  'reply.pinLimit': 'You can pin up to {count} messages. Unpin one first.',
  'reply.pinFailed': 'The pin was not saved. Try again.',
};
