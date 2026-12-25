/**
 * My partner is on a new phone: what I sent for the old one and they had not received is
 * encrypted again for the new key, from the values only I can still open (PRIVACY_DESIGN.md
 * §3.4). Files are not uploaded again. A secret cannot be, as I keep no copy of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ItemContext } from '@/features/crypto/envelope';
import type { ServerKey } from '@/features/crypto/logic';
import { supabase } from '@/lib/supabase';

import { openValue, type SealedColumns } from './open';
import { sealing, type Sealer } from './sealing';

const LIMIT = 500;

type Item = {
  table:
    'messages' | 'scheduled_messages' | 'scheduled_arrivals' | 'room_sounds' | 'space_stickers';
  row: SealedColumns & { id: string };
  context: Omit<ItemContext, 'senderId'>;
};

/** Every value of mine sealed for another key than the partner's current one. */
async function pending(spaceId: string, userId: string, partner: ServerKey): Promise<Item[]> {
  const mine = (table: Item['table'], owner: 'sender_id' | 'created_by') =>
    supabase
      .from(table as 'messages')
      .select('*')
      .eq('space_id', spaceId)
      .eq(owner as 'sender_id', userId)
      .not('sealed', 'is', null)
      .neq('recipient_key', partner.keyId)
      .limit(LIMIT);
  // Sent since the old phone last heard from the server; all of it when that is unknown.
  const since = partner.deliveredBefore ?? '1970-01-01T00:00:00Z';
  const [messages, schedules, arrivals, sounds, stickers] = await Promise.all([
    mine('messages', 'sender_id').is('deleted_at', null).gt('created_at', since),
    mine('scheduled_messages', 'sender_id'),
    mine('scheduled_arrivals', 'sender_id').gt('delivered_at', since),
    mine('room_sounds', 'created_by'),
    mine('space_stickers', 'created_by'),
  ]);
  const items: Item[] = [];
  const add = <R extends Item['row']>(
    table: Item['table'],
    result: { data: unknown; error: { message: string } | null },
    context: (row: R) => Omit<ItemContext, 'senderId' | 'spaceId'>,
  ) => {
    if (result.error) throw new Error(result.error.message);
    for (const row of result.data as R[]) {
      items.push({ table, row, context: { ...context(row), spaceId } });
    }
  };
  add<Item['row'] & { client_id: string }>('messages', messages, (row) => ({
    table: 'messages',
    itemId: row.client_id,
  }));
  add('scheduled_messages', schedules, (row) => ({ table: 'scheduled_messages', itemId: row.id }));
  add<Item['row'] & { schedule_id: string }>('scheduled_arrivals', arrivals, (row) => ({
    table: 'scheduled_messages',
    itemId: row.schedule_id,
  }));
  add('room_sounds', sounds, (row) => ({ table: 'room_sounds', itemId: row.id }));
  add('space_stickers', stickers, (row) => ({ table: 'space_stickers', itemId: row.id }));
  return items;
}

/** False when something could not be done yet; it is tried again. */
async function reseal(item: Item, sealer: Sealer): Promise<boolean> {
  const payload = await openValue(sealer.userId, item.row, {
    ...item.context,
    senderId: sealer.userId,
  });
  // A value this phone cannot open either (made on a phone before it) stays as it is.
  if (!payload) return true;
  const rev = (item.row.rev ?? 1) + 1;
  const { error } = await supabase.rpc('reseal_item', {
    p_table: item.table,
    p_id: item.row.id,
    p_sealed: sealer.seal(item.context, rev, payload),
    p_sender_key: sealer.senderKey,
    p_recipient_key: sealer.recipientKey,
    p_rev: rev,
  });
  return !error;
}

const doneKey = (userId: string, spaceId: string) => `ma3an.resealed.${userId}.${spaceId}`;

/** Does nothing when it already ran for this key of my partner. Never throws. */
export async function resealFor(spaceId: string, partner: ServerKey): Promise<void> {
  try {
    const how = await sealing(spaceId);
    if (how.mode !== 'sealed' || how.sealer.recipientKey !== partner.keyId) return;
    const { sealer } = how;
    const marker = doneKey(sealer.userId, spaceId);
    if ((await AsyncStorage.getItem(marker)) === partner.keyId) return;
    let all = true;
    for (const item of await pending(spaceId, sealer.userId, partner)) {
      all = (await reseal(item, sealer)) && all;
    }
    if (all) await AsyncStorage.setItem(marker, partner.keyId);
  } catch {
    // Tried again at the next start.
  }
}
