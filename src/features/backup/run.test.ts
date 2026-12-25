import { uploadBackup } from './api';
import { getRun, resetRuns, runBackup, subscribeRuns } from './run';

jest.mock('./api', () => ({ uploadBackup: jest.fn() }));

const upload = jest.mocked(uploadBackup);
const prepare = async () => ({ uri: 'file:///b', name: 'b' });
const uploaded = { data: { id: 'f', name: 'b', size: 10, modifiedTime: '' }, error: null };

beforeEach(() => {
  jest.clearAllMocks();
  resetRuns();
});

it('goes from preparing through progress to done', async () => {
  upload.mockImplementation(async (_user, _uri, _name, onProgress) => {
    onProgress?.(5, 10);
    return uploaded;
  });
  const seen: string[] = [];
  const stop = subscribeRuns(() => seen.push(getRun('u1').state));
  await runBackup('u1', prepare);
  stop();
  expect(seen).toEqual(['preparing', 'uploading', 'done']);
  expect(getRun('u2')).toEqual({ state: 'idle' });
});

it('reports a failed upload or a file that could not be made', async () => {
  upload.mockResolvedValue({ data: null, error: 'full' });
  await expect(runBackup('u1', prepare)).resolves.toEqual({ state: 'failed', error: 'full' });
  const broken = await runBackup('u1', async () => {
    throw new Error('disk');
  });
  expect(broken.state).toBe('failed');
});

it('runs one backup at a time', async () => {
  upload.mockResolvedValue(uploaded);
  const first = runBackup('u1', prepare);
  await expect(runBackup('u1', prepare)).resolves.toEqual({ state: 'preparing' });
  await first;
  expect(upload).toHaveBeenCalledTimes(1);
});

it('keeps nothing after sign-out, even from a run that finishes later', async () => {
  upload.mockResolvedValue(uploaded);
  const run = runBackup('u1', prepare);
  resetRuns();
  await run;
  expect(getRun('u1')).toEqual({ state: 'idle' });
});
