import type { Message } from '../types';
import { rememberFile } from './files';
import { openValue } from './open';
import { currentUserId } from './sealing';

async function openMessage(userId: string, row: Message): Promise<Message> {
  const payload = await openValue(userId, row, {
    table: 'messages',
    spaceId: row.space_id,
    senderId: row.sender_id,
    itemId: row.client_id,
  });
  if (!payload) return { ...row, sealed: null, unreadable: true };
  if (payload.file) await rememberFile({ userId, spaceId: row.space_id }, payload.file);
  return {
    ...row,
    sealed: null,
    body: row.kind === 'text' ? (payload.text ?? null) : null,
    item_id: row.item_id ?? payload.sticker ?? payload.sound ?? null,
    link_preview: (payload.preview ?? null) as Message['link_preview'],
  };
}

/** Rows as the server gave them, made readable. Plain rows pass through untouched. */
export async function openMessages(rows: Message[]): Promise<Message[]> {
  if (!rows.some((row) => row.sealed)) return rows;
  const userId = await currentUserId();
  const opened: Message[] = [];
  for (const row of rows) opened.push(row.sealed ? await openMessage(userId, row) : row);
  return opened;
}

export async function openOne(row: Message): Promise<Message> {
  return row.sealed ? (await openMessages([row]))[0] : row;
}
