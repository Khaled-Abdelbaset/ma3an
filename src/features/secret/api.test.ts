import { supabase } from '@/lib/supabase';

import { loadSecrets, openSecret, sendStickerSecret } from './api';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const rpc = supabase.rpc as unknown as jest.Mock;

describe('sticker secrets', () => {
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockResolvedValue({ data: [{ status: 'open' }], error: null });
  });

  it('seals the id, with a timer only when one is chosen', async () => {
    await sendStickerSecret('room', 'id', 'st/love-hug', null);
    await sendStickerSecret('room', 'id2', 'st/love-hug', 5);
    expect(rpc.mock.calls[0]).toEqual([
      'send_sticker_secret',
      { p_space: 'room', p_id: 'id', p_item: 'st/love-hug' },
    ]);
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_seconds: 5 });
  });

  it('tells the server it can draw a sticker only when opening one', async () => {
    await openSecret('s', 'o', true);
    await openSecret('s', 'o', false);
    expect(rpc.mock.calls[0][1]).toEqual({ p_secret: 's', p_open_id: 'o', p_stickers: true });
    // Words and voice keep opening against a database without the sticker migration.
    expect(rpc.mock.calls[1][1]).toEqual({ p_secret: 's', p_open_id: 'o' });
  });
});

describe('loadSecrets', () => {
  it('reads a history longer than one page', async () => {
    const range = jest.fn((from: number) =>
      Promise.resolve({
        data: Array.from({ length: from === 0 ? 1000 : 3 }, (_, i) => ({ id: `${from + i}` })),
        error: null,
      }),
    );
    const query = {
      select: () => query,
      eq: () => query,
      is: () => query,
      order: () => query,
      range,
    };
    (supabase as unknown as { from: unknown }).from = () => query;

    const result = await loadSecrets('room');

    expect(result.data).toHaveLength(1003);
    expect(range.mock.calls.map(([from]) => from)).toEqual([0, 1000]);
  });
});
