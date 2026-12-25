/**
 * MA3-322 (V4-8): after my message is on the server, make the preview of its first link and
 * attach it. The send never waits for a website: the words go first, the card follows. Offline,
 * the words wait in the outbox and the card is made when they are sent. When anything fails the
 * message simply stays without a card.
 */
import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { keepMessage } from '../local/room';
import { withMessage } from '../logic';
import type { History, Message } from '../types';
import { saveLinkPreview } from './api';
import { buildPreview } from './build';
import { findLinks } from './detect';

type Room = { client: QueryClient; userId: string; spaceId: string };

export async function attachLinkPreview(room: Room, message: Message): Promise<void> {
  if (message.kind !== 'text' || !message.body || message.deleted_at || message.link_preview)
    return;
  const [link] = findLinks(message.body);
  if (!link) return;
  try {
    const preview = await buildPreview(link);
    if (!preview) return;
    const saved = await saveLinkPreview(message.id, preview);
    if (!saved) return;
    keepMessage(room, saved, false);
    const key = queryKeys.roomMessages(room.userId, room.spaceId);
    room.client.setQueryData<History>(key, (history) =>
      history ? withMessage(history, saved, false) : history,
    );
    if (room.client.isFetching({ queryKey: key })) {
      void room.client.invalidateQueries({ queryKey: key });
    }
  } catch {
    // No preview.
  }
}
