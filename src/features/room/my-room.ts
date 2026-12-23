/** MA3-322 (ROOM_PLAN §9): the Room is a space of its own kind, one per person, apart from Tasks. */
export type MyRoom = {
  id: string;
  title: string;
  inviteCode: string | null;
  isOwner: boolean;
  /** Null while waiting for the partner. */
  partnerId: string | null;
};

type RoomRow = {
  id: string;
  title: string;
  invite_code: string | null;
  owner_id: string;
  space_members: { user_id: string }[];
};

export function roomFromRow(row: RoomRow, userId: string): MyRoom {
  return {
    id: row.id,
    title: row.title,
    inviteCode: row.invite_code,
    isOwner: row.owner_id === userId,
    partnerId: row.space_members.find((m) => m.user_id !== userId)?.user_id ?? null,
  };
}
