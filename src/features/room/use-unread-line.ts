import { useEffect, useMemo, useState } from 'react';

import { loadChatMark } from './api';
import type { ThreadItem } from './logic';
import { roomStore } from './local';
import type { Message } from './types';
import { MAX_UNREAD_PAGES, needsOlder, readMark, withUnreadLine } from './unread';

/** The server is not waited for longer than this: the phone's own mark is used. */
const SERVER_WAIT_MS = 3000;
/** The record on the phone holding the time of the newest message of my partner I have seen. */
const KEY = 'chatReadAt';

/** Keeps the mark on the phone too, for opening the chat offline. */
export function keepChatMark(userId: string, spaceId: string, at: string): void {
  const epoch = roomStore.epoch();
  void roomStore.setValue({ userId, spaceId }, KEY, at, epoch).catch(() => {});
}

async function loadMark(userId: string, spaceId: string): Promise<number | null> {
  const [local, server] = await Promise.all([
    roomStore.getValue<string>({ userId, spaceId }, KEY).catch(() => null),
    Promise.race([
      loadChatMark(spaceId, userId),
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), SERVER_WAIT_MS)),
    ]),
  ]);
  return readMark(server, local);
}

/**
 * The unread line for one visit of the chat. The mark is read once, before the chat marks
 * anything as read (`ready` says when it may), and the line is drawn once the history is fresh
 * and reaches back to the mark. It then stays as it is until the screen is left.
 */
export function useUnreadLine({
  userId,
  spaceId,
  messages,
  fresh,
  hasOlder,
  olderFailed,
  pages,
  loadOlder,
}: {
  userId: string;
  spaceId: string;
  /** Newest first. */
  messages: Message[];
  /** The server (or, offline, the phone's copy) has answered since the chat was opened. */
  fresh: boolean;
  hasOlder: boolean;
  olderFailed: boolean;
  pages: number;
  loadOlder: () => void;
}) {
  const [mark, setMark] = useState<number | null>();
  const [upTo, setUpTo] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    let gone = false;
    void loadMark(userId, spaceId).then((at) => {
      if (!gone) setMark(at);
    });
    return () => {
      gone = true;
    };
  }, [userId, spaceId]);

  const searching =
    typeof mark === 'number' &&
    fresh &&
    hasOlder &&
    !olderFailed &&
    pages < MAX_UNREAD_PAGES &&
    needsOlder(messages, mark);

  useEffect(() => {
    if (searching && upTo === null) loadOlder();
  }, [searching, upTo, pages, loadOlder]);

  // Set while rendering, so what arrives after this render is not part of the line.
  if (upTo === null && typeof mark === 'number' && fresh && !searching) {
    setUpTo(messages.length ? Date.parse(messages[0].created_at) : 0);
  }

  const place = useMemo(
    () => (thread: ThreadItem[]) =>
      typeof mark === 'number' && upTo !== null
        ? withUnreadLine(thread, messages, userId, mark, upTo)
        : thread,
    [mark, upTo, messages, userId],
  );

  return { ready: mark !== undefined, place };
}
