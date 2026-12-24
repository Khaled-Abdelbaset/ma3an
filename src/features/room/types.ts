import type { InfiniteData } from '@tanstack/react-query';

import type { Database } from '@/types/database';

export type Message = Database['public']['Tables']['messages']['Row'];
export type Receipt = Database['public']['Tables']['room_receipts']['Row'];

/** Where the next older page starts: the oldest message already loaded. */
export type Cursor = { createdAt: string; id: string };

/** The loaded history: pages newest first, each page newest first. */
export type History = InfiniteData<Message[], Cursor | null>;

/** A message of mine that the server has not confirmed. Also kept on disk until it is sent. */
export type Outgoing = {
  clientId: string;
  /** Empty for a sticker. */
  body: string;
  /** Set for a sticker message only. */
  itemId?: string;
  /** The phone's clock, for the time shown while sending. */
  createdAt: string;
  /** `waiting`: the server cannot be reached yet (MS8). */
  status: 'sending' | 'waiting' | 'failed';
  /** Why it failed, already translated. */
  error: string | null;
};

export type Tick = 'sending' | 'waiting' | 'failed' | 'sent' | 'delivered' | 'read';
