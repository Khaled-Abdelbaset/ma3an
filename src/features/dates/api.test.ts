import { roomWriter } from '@/features/room/sealed/room-seal';
import { supabase } from '@/lib/supabase';

import { saveSpecialDate, type DateDraft } from './api';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/features/room/sealed/room-seal', () => ({
  roomWriter: jest.fn(),
  openRoomRow: jest.fn(),
}));

const draft: DateDraft = {
  title: 'Dinner',
  date: '2027-03-01',
  time: '19:30',
  kind: 'countdown',
  icon: 'heart',
  offsets: [0],
  showOnHome: false,
};

const insert = jest.fn(async (_row: Record<string, unknown>) => ({ error: null }));

beforeEach(() => {
  insert.mockClear();
  jest.mocked(supabase.from).mockReturnValue({ insert } as never);
});

it('stores the time in its column while the Room is readable', async () => {
  jest.mocked(roomWriter).mockResolvedValue({ mode: 'plain' } as never);
  await saveSpecialDate('s', draft);
  expect(insert.mock.calls[0][0]).toMatchObject({ at_time: '19:30', date: '2027-03-01' });
});

it('sends the time only sealed once the Room is switched', async () => {
  const seal = jest.fn((_id: string, _value: object) => 'cipher');
  jest.mocked(roomWriter).mockResolvedValue({ mode: 'sealed', seal, epoch: 1 } as never);
  await saveSpecialDate('s', draft);
  expect(seal.mock.calls[0][1]).toMatchObject({ at_time: '19:30' });
  expect(insert.mock.calls[0][0]).toMatchObject({ at_time: null, sealed: 'cipher' });
});
