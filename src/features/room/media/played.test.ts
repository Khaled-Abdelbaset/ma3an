import { supabase } from '@/lib/supabase';

import { loadPlayedAt, markVoicePlayed } from './api';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
jest.mock('../sealed/messages', () => ({ openOne: jest.fn() }));
jest.mock('../sealed/sealing', () => ({ retryStale: jest.fn(), sealing: jest.fn() }));

function answer(result: { data: unknown; error: unknown }) {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => result };
  jest.mocked(supabase.from).mockReturnValue(query as never);
}

describe('the played mark of a voice message', () => {
  it('asks the server to mark it, and says nothing when that fails', async () => {
    jest.mocked(supabase.rpc).mockRejectedValueOnce(new Error('network'));
    await expect(markVoicePlayed('v')).resolves.toBeUndefined();
    expect(supabase.rpc).toHaveBeenCalledWith('mark_voice_played', { p_media: 'v' });
  });

  it('reads when it was first played', async () => {
    answer({ data: { played_at: '2026-12-27T10:00:00Z' }, error: null });
    await expect(loadPlayedAt('v')).resolves.toEqual({
      data: '2026-12-27T10:00:00Z',
      error: null,
    });
    answer({ data: null, error: null });
    await expect(loadPlayedAt('v')).resolves.toEqual({ data: null, error: null });
  });

  it('is an error, not "not played", on a server without the mark', async () => {
    answer({ data: null, error: { message: 'column room_media.played_at does not exist' } });
    expect((await loadPlayedAt('v')).error).toBeTruthy();
  });
});
