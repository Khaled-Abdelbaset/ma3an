import type { Message } from '../types';

/** The pin tapped in the list, for the chat underneath to go to once it is on screen again. */
let pending: { spaceId: string; message: Message } | null = null;

export function setPendingJump(spaceId: string, message: Message) {
  pending = { spaceId, message };
}

/** Hands it over once. */
export function takePendingJump(spaceId: string): Message | null {
  if (pending?.spaceId !== spaceId) return null;
  const { message } = pending;
  pending = null;
  return message;
}
