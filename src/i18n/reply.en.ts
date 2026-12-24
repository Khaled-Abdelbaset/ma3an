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
  'reply.pinsAll': 'See all pinned messages',
  'reply.pinNext': 'Goes to this pinned message, {at} of {count}',
  'reply.jumpHint': 'Goes to the original message',
  'reply.jumpDeletedTitle': 'It was deleted',
  'reply.jumpDeleted': 'The original message was deleted, so there is nothing to go back to.',
  'reply.jumpGoneTitle': "It isn't here any more",
  'reply.jumpGone': 'The original message is no longer in this chat.',
  'reply.jumpFailedTitle': "Couldn't get there",
  'reply.jumpFailed': 'Older messages did not load. Check your connection and try again.',
  'reply.pin': 'Keep this one',
  'reply.unpin': 'Unpin',
  'reply.pinnedTitle': 'Pinned messages',
  'reply.pinnedCount': 'Pinned: {count}',
  'reply.noPinsTitle': 'No pinned messages',
  'reply.noPinsMessage': 'Press and hold a message, then choose “Pin”.',
  'reply.pinLimit': 'You can pin up to {count} messages. Unpin one first.',
  'reply.pinFailed': 'The pin was not saved. Try again.',
};
