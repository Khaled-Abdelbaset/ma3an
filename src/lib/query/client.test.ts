import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client';

import { PERSIST_KEY, clearQueryCache, createAppPersister, createAppQueryClient } from './client';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    store,
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
    removeItem: async (k: string) => void store.delete(k),
  };
}

async function filled(userId: string) {
  const client = createAppQueryClient();
  made.push(client);
  client.setQueryData(['spaces', userId], [{ id: 's1', title: 'Us' }]);
  client.setQueryData(['room', userId, 's1'], ['private message']);
  client.setQueryData(['photo', 'p.jpg'], 'https://x/storage/v1/object/sign/p?t=1');
  return client;
}

const made: ReturnType<typeof createAppQueryClient>[] = [];

afterEach(() => {
  // Clearing stops the garbage-collection timers, so Jest can exit cleanly.
  made.splice(0).forEach((c) => c.clear());
});

describe('disk copy with a mocked storage', () => {
  it('survives a restart for allowlisted data only', async () => {
    const storage = memoryStorage();
    const persister = createAppPersister(storage);
    const before = await filled('u1');
    await persistQueryClientSave({ queryClient: before, persister, buster: '1:u1' });
    expect(storage.store.has(PERSIST_KEY)).toBe(true);

    const after = createAppQueryClient();
    made.push(after);
    await persistQueryClientRestore({
      queryClient: after,
      persister,
      buster: '1:u1',
      maxAge: 1e12,
    });
    expect(after.getQueryData(['spaces', 'u1'])).toEqual([{ id: 's1', title: 'Us' }]);
    expect(after.getQueryData(['room', 'u1', 's1'])).toBeUndefined();
    expect(after.getQueryData(['photo', 'p.jpg'])).toBeUndefined();
    expect(storage.store.get(PERSIST_KEY)).not.toContain('private message');
  });

  it('shows another account nothing: a different buster throws the copy away', async () => {
    const storage = memoryStorage();
    const persister = createAppPersister(storage);
    await persistQueryClientSave({ queryClient: await filled('u1'), persister, buster: '1:u1' });

    const other = createAppQueryClient();
    made.push(other);
    await persistQueryClientRestore({
      queryClient: other,
      persister,
      buster: '1:u2',
      maxAge: 1e12,
    });
    expect(other.getQueryData(['spaces', 'u1'])).toBeUndefined();
    expect(storage.store.has(PERSIST_KEY)).toBe(false);
  });

  it('a new app version also drops the copy', async () => {
    const storage = memoryStorage();
    const persister = createAppPersister(storage);
    await persistQueryClientSave({ queryClient: await filled('u1'), persister, buster: '1:u1' });
    const next = createAppQueryClient();
    made.push(next);
    await persistQueryClientRestore({ queryClient: next, persister, buster: '2:u1', maxAge: 1e12 });
    expect(next.getQueryData(['spaces', 'u1'])).toBeUndefined();
  });

  it('sign-out empties memory and disk, and a late write does not bring it back', async () => {
    const storage = memoryStorage();
    const persister = createAppPersister(storage);
    const client = await filled('u1');
    await persistQueryClientSave({ queryClient: client, persister, buster: '1:u1' });

    await clearQueryCache({ client, persister }, storage);
    expect(client.getQueryData(['spaces', 'u1'])).toBeUndefined();
    expect(storage.store.has(PERSIST_KEY)).toBe(false);

    await persister.persistClient({
      timestamp: Date.now(),
      buster: '1:u1',
      clientState: { mutations: [], queries: [] },
    });
    expect(storage.store.has(PERSIST_KEY)).toBe(false);
  });
});

describe('client defaults', () => {
  it('attempts requests and mutations without waiting for a network signal', () => {
    const client = createAppQueryClient();
    expect(client.getDefaultOptions().queries?.networkMode).toBe('always');
    expect(client.getDefaultOptions().mutations?.networkMode).toBe('always');
    expect(client.getDefaultOptions().mutations?.retry).toBe(0);
  });
});
