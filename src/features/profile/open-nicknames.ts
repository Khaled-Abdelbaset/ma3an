/** Nicknames of a switched Room are sealed; Tasks nicknames are words, as before. */
import { openRoomRow } from '@/features/room/sealed/room-seal';

export type StoredNickname = {
  space_id: string;
  owner_id: string;
  nickname: string | null;
  sealed?: string | null;
  epoch?: number | null;
};

/** The words of a row, or null when this phone cannot open it. */
export async function nicknameText(row: StoredNickname): Promise<string | null> {
  if (!row.sealed) return row.nickname;
  // A nickname is decoration: not being able to read it must not fail the screen around it.
  const value = await openRoomRow<{ nickname: string }>(
    row.space_id,
    'nicknames',
    row.owner_id,
    row,
  ).catch(() => null);
  return value?.nickname ?? null;
}
