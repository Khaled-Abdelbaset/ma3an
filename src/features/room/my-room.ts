import { t } from '@/i18n';

/** MA3-322 (ROOM_PLAN §9): the Room is a space of its own kind, one per person, apart from Tasks. */
export type MyRoom = {
  id: string;
  title: string;
  /** The name the two gave it, or null. */
  name: string | null;
  inviteCode: string | null;
  isOwner: boolean;
  /** Null while waiting for the partner. */
  partnerId: string | null;
};

type RoomRow = {
  id: string;
  title: string;
  room_name: string | null;
  invite_code: string | null;
  owner_id: string;
  space_members: { user_id: string }[];
};

export function roomFromRow(row: RoomRow, userId: string): MyRoom {
  return {
    id: row.id,
    title: row.title,
    name: row.room_name,
    inviteCode: row.invite_code,
    isOwner: row.owner_id === userId,
    partnerId: row.space_members.find((m) => m.user_id !== userId)?.user_id ?? null,
  };
}

export const ROOM_NAME_MAX = 40;

/** What heads the Room: its own name, else the two of us; `partner` is null while I am alone. */
export function roomTitle(name: string | null, mine: string, partner: string | null): string {
  if (name) return name;
  return partner ? t('roomHome.pair', { me: mine, partner }) : t('room.title');
}
