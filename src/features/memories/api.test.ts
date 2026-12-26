import { loadMemories, newAttempt, saveMemory } from './api';

const mockValues = new Map<string, unknown>();
const mockRemovedFiles: string[] = [];
let mockRows: unknown[] | null = [];
let mockWriter = 'plain';
const mockRpc = jest.fn();
const mockUpload = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: async () =>
              mockRows ? { data: mockRows, error: null } : { error: { message: 'offline' } },
          }),
        }),
      }),
    }),
  },
}));
jest.mock('@/i18n', () => ({ t: (key: string) => key }));
jest.mock('@/features/room/logic', () => ({ newClientId: () => 'id' }));
jest.mock('@/features/room/local', () => ({
  roomStore: {
    epoch: () => 1,
    values: async () => [...mockValues].map(([key, value]) => ({ key, value })),
    setValue: async (_: unknown, key: string, value: unknown) => mockValues.set(key, value),
    removeValue: async (_: unknown, key: string) => mockValues.delete(key),
    removeFile: async (_: unknown, name: string) => mockRemovedFiles.push(name),
    fileUri: async (_: unknown, name: string) => `file:///${name}`,
  },
}));
jest.mock('@/features/room/media/api', () => ({
  mediaLink: jest.fn(),
  uploadMedia: (...args: unknown[]) => mockUpload(...args),
}));
jest.mock('@/features/room/media/pick-photo', () => ({ shrinkPhoto: jest.fn() }));
jest.mock('@/features/room/sealed/files', () => ({
  keepSealedFile: jest.fn(),
  sealBytes: jest.fn(),
}));
jest.mock('@/features/room/sealed/sealing', () => ({ currentUserId: async () => 'me' }));
jest.mock('@/features/room/sealed/room-seal', () => ({
  forgetRoomState: jest.fn(),
  roomWriter: async () => ({ mode: mockWriter }),
  // The sealed text stands for the value; "?" for one this phone cannot open.
  openRoomRow: async (_s: string, _t: string, _id: string, { sealed }: { sealed: string }) => {
    if (sealed === '?') return null;
    // "title@HH:MM" stands for a memory that was given a time.
    const [title, time] = sealed.split('@');
    return { title, note: null, photo: null, ...(time ? { time } : null) };
  },
}));

const row = (id: string, over: object = {}) => ({
  id,
  space_id: 's',
  author_id: 'them',
  kind: 'moment',
  day: '2026-01-01',
  opens_at: null,
  photo_id: null,
  created_at: '2026-01-01T00:00:00Z',
  memory_bodies: { sealed: `title of ${id}`, epoch: 1 },
  ...over,
});

beforeEach(() => {
  mockValues.clear();
  mockRemovedFiles.length = 0;
  mockRows = [];
  mockWriter = 'plain';
  mockRpc.mockReset();
  mockUpload.mockReset();
});

describe('loadMemories', () => {
  it('shows a letter the server withholds as a locked envelope', async () => {
    mockRows = [row('l', { kind: 'letter', day: '2999-01-01', memory_bodies: null })];
    const { memories } = await loadMemories('s');
    expect(memories).toMatchObject([{ id: 'l', locked: true, title: null, photoUri: null }]);
  });

  it('leaves out what it cannot open and holds no copy of', async () => {
    mockRows = [row('a'), row('b', { memory_bodies: { sealed: '?', epoch: 1 } })];
    const { memories } = await loadMemories('s');
    expect(memories.map((m) => m.id)).toEqual(['a']);
  });

  it('reads the sealed time, and none from a memory or a copy made without one', async () => {
    mockRows = [row('a', { memory_bodies: { sealed: 'walk@21:30', epoch: 1 } }), row('b')];
    const { memories } = await loadMemories('s');
    expect(memories.map((m) => [m.id, m.time])).toEqual([
      ['a', '21:30'],
      ['b', null],
    ]);

    const { time: _, ...old } = mockValues.get('memory:b') as { time: string | null };
    mockValues.set('memory:b', old);
    mockRows = null;
    const offline = await loadMemories('s');
    expect(offline.memories.map((m) => m.time)).toEqual(['21:30', null]);
  });

  it('keeps a copy, shows it offline, and drops what its maker deleted', async () => {
    mockRows = [row('a'), row('b')];
    await loadMemories('s');
    mockValues.set('memory:b', { ...(mockValues.get('memory:b') as object), photo: 'p.jpg' });

    mockRows = null;
    const offline = await loadMemories('s');
    expect(offline.error).toBe('memories.errLoad');
    expect(offline.memories).toHaveLength(2);

    mockRows = [row('a')];
    await loadMemories('s');
    expect([...mockValues.keys()]).toEqual(['memory:a']);
    expect(mockRemovedFiles).toEqual(['p.jpg']);
  });
});

describe('saveMemory', () => {
  const input = { kind: 'moment' as const, day: '2026-01-01', title: 'x' };

  it.each([
    ['plain', 'memories.errNotReady'],
    ['locked', 'keys.roomLocked'],
  ])('sends nothing readable from a %s Room', async (mode, error) => {
    mockWriter = mode;
    const result = await saveMemory('s', input, newAttempt());
    expect(result.error).toBe(error);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockUpload).not.toHaveBeenCalled();
  });
});
