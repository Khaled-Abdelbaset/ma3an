import type * as Storage from './storage';

const mockStore = new Map<string, string>();
const mockStorage = {
  getAllKeys: jest.fn(async () => [...mockStore.keys()]),
  getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => void mockStore.set(key, value)),
};
jest.mock('@react-native-async-storage/async-storage', () => mockStorage);

/** A new start of the app: the once-per-run answer is forgotten, the storage is not. */
function start(): typeof Storage {
  let loaded!: typeof Storage;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('./storage');
  });
  return loaded;
}

beforeEach(() => mockStore.clear());

it('never shows on a fresh install, on the first start or after using it', async () => {
  expect(await start().checkWhatsNew()).toBeNull();
  mockStore.set('sb-abc-auth-token', '{}');
  expect(await start().checkWhatsNew()).toBeNull();
});

it('shows after an update until it is closed, then never again', async () => {
  mockStore.set('sb-abc-auth-token', '{}');
  expect(await start().checkWhatsNew()).not.toBeNull();
  // Killed without closing it: still due.
  const app = start();
  expect(await app.checkWhatsNew()).not.toBeNull();
  await app.markWhatsNewSeen();
  expect(await start().checkWhatsNew()).toBeNull();
});

it('decides once per run, from the storage as it was at the first call', async () => {
  const app = start();
  const first = app.checkWhatsNew();
  mockStore.set('ma3an.query-cache.v1', '{}');
  expect(app.checkWhatsNew()).toBe(first);
  expect(await first).toBeNull();
});

it('says nothing when storage cannot be read', async () => {
  mockStorage.getAllKeys.mockRejectedValueOnce(new Error('broken'));
  expect(await start().checkWhatsNew()).toBeNull();
  expect(mockStore.size).toBe(0);
});
