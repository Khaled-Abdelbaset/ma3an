import type { InfiniteData } from '@tanstack/react-query';

import type { Database } from '@/types/database';

import type { MessageMedia } from './media/logic';

export type Message = Database['public']['Tables']['messages']['Row'];
export type Receipt = Database['public']['Tables']['room_receipts']['Row'];

/** Where the next older page starts: the oldest message already loaded. */
export type Cursor = { createdAt: string; id: string };

/** The loaded history: pages newest first, each page newest first. */
export type History = InfiniteData<Message[], Cursor | null>;

/** A message of mine that the server has not confirmed. Kept in memory only, like the history. */
export type Outgoing = {
  clientId: string;
  /** Empty for a sticker. */
  body: string;
  /** Set for a sticker message only. */
  itemId?: string;
  /** Set for a photo, voice note or sound only (MA3-11). */
  media?: MessageMedia;
  /** The phone's clock, for the time shown while sending. */
  createdAt: string;
  status: 'sending' | 'failed';
  /** Why it failed, already translated. */
  error: string | null;
};

export type Tick = 'sending' | 'failed' | 'sent' | 'delivered' | 'read';
