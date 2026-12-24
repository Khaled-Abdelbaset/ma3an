import { roomFromRow } from './my-room';

const row = (members: string[]) => ({
  id: 'r',
  title: 'غرفتنا',
  room_name: null,
  invite_code: 'ABC234',
  owner_id: 'me',
  space_members: members.map((user_id) => ({ user_id })),
});

describe('roomFromRow', () => {
  it('has no partner while waiting', () =>
    expect(roomFromRow(row(['me']), 'me')).toMatchObject({ partnerId: null, isOwner: true }));
  it('finds the other one of the two', () =>
    expect(roomFromRow(row(['me', 'you']), 'you')).toMatchObject({
      partnerId: 'me',
      isOwner: false,
    }));
});
