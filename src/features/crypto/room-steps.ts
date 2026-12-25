/** What, if anything, my phone should do about the Room key now (PRIVACY_DESIGN.md §14). Pure. */

export type Wrap = {
  userId: string;
  senderId: string;
  senderKey: string;
  recipientKey: string;
};

export type RoomFacts = {
  me: string;
  ownerId: string;
  partnerId: string | null;
  /** My partner's current phone key; null when their app has published none. */
  partnerKey: string | null;
  switched: boolean;
  epoch: number;
  keyStale: boolean;
  hasKey: boolean;
  sealOld: boolean;
  /** The wraps of the current epoch. */
  wraps: Wrap[];
};

export type RoomStep =
  | 'none'
  /** Make a new key: someone left. */
  | 'rotate'
  /** "Let them see your Room's details?" */
  | 'ask'
  | 'switch'
  /** Switched, and the other phone has not sent me the key yet. */
  | 'waiting'
  /** Replace the old readable rows. */
  | 'convert';

/** My partner's current phone has the key: I wrapped it for that key, or they sent it with it. */
export function partnerHasKey({ partnerId, partnerKey, wraps }: RoomFacts): boolean {
  return wraps.some(
    (wrap) =>
      (wrap.userId === partnerId && wrap.recipientKey === partnerKey) ||
      (wrap.senderId === partnerId && wrap.senderKey === partnerKey),
  );
}

export function roomStep(facts: RoomFacts): RoomStep {
  const { me, ownerId, partnerId, partnerKey, switched, epoch, keyStale, hasKey } = facts;
  if (keyStale) return hasKey ? 'rotate' : switched ? 'waiting' : 'none';
  if (switched && !hasKey) return 'waiting';
  if (partnerId && partnerKey) {
    // The first key is made by whoever made the Room.
    if (epoch === 0) return ownerId === me ? 'ask' : 'none';
    if (hasKey && !partnerHasKey(facts)) return 'ask';
    if (hasKey && !switched) return 'switch';
  }
  return switched && hasKey && facts.sealOld ? 'convert' : 'none';
}
