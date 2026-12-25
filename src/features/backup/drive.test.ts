import { CHUNK_BYTES, createDrive, type DriveDeps, type DriveResponse } from './drive';

type Call = Parameters<DriveDeps['fetch']>[1] & { url: string };

const answer = (
  status: number,
  body: unknown = '',
  headers: Record<string, string> = {},
): DriveResponse => ({
  status,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});

/** A Drive that gives the queued answers in order and records what was asked. */
function fake(...answers: (DriveResponse | Error)[]) {
  const calls: Call[] = [];
  let token = 1;
  const drive = createDrive({
    fetch: async (url, init) => {
      calls.push({ url, ...init });
      const next = answers.shift();
      if (!next) throw new Error('unexpected request');
      if (next instanceof Error) throw next;
      return next;
    },
    getToken: async (stale) => {
      if (stale) token += 1;
      return `token${token}`;
    },
    sleep: async () => {},
  });
  return { drive, calls };
}

const source = (size: number) => ({
  size,
  read: async (_offset: number, length: number) => new Uint8Array(length),
});

const session = answer(200, '', { location: 'https://upload/session' });
const done = answer(200, { id: 'f1', name: 'b', size: '10', modifiedTime: '2026-12-25T10:00:00Z' });
const ranges = (calls: Call[]) => calls.slice(1).map((c) => c.headers['Content-Range']);

describe('list', () => {
  it('reads every page of the app folder', async () => {
    const { drive, calls } = fake(
      answer(200, { files: [{ id: 'a', name: 'x', size: '5' }], nextPageToken: 'p2' }),
      answer(200, { files: [{ id: 'b', name: 'y' }] }),
    );
    const files = await drive.list();
    expect(files.map((f) => [f.id, f.size])).toEqual([
      ['a', 5],
      ['b', 0],
    ]);
    expect(calls[0].url).toContain('spaces=appDataFolder');
    expect(calls[1].url).toContain('pageToken=p2');
  });

  it('asks for a new token once when Google refuses the old one', async () => {
    const { drive, calls } = fake(answer(401), answer(200, { files: [] }));
    await expect(drive.list()).resolves.toEqual([]);
    expect(calls.map((c) => c.headers.Authorization)).toEqual(['Bearer token1', 'Bearer token2']);
  });

  it('names what went wrong', async () => {
    await expect(fake(answer(401), answer(401)).drive.list()).rejects.toMatchObject({
      code: 'auth',
    });
    await expect(fake(answer(403, 'storageQuotaExceeded')).drive.list()).rejects.toMatchObject({
      code: 'full',
    });
    await expect(fake(new Error('offline')).drive.list()).rejects.toMatchObject({
      code: 'network',
    });
  });
});

describe('upload', () => {
  it('creates the file in the app folder', async () => {
    const { drive, calls } = fake(session, done);
    await expect(drive.upload('b', source(10))).resolves.toMatchObject({ id: 'f1', size: 10 });
    expect(JSON.parse(calls[0].body as string)).toEqual({ name: 'b', parents: ['appDataFolder'] });
    expect(ranges(calls)).toEqual(['bytes 0-9/10']);
  });

  it('sends a large file in pieces', async () => {
    const total = CHUNK_BYTES + 5;
    const { drive, calls } = fake(
      session,
      answer(308, '', { range: `bytes=0-${CHUNK_BYTES - 1}` }),
      done,
    );
    const progress: number[] = [];
    await drive.upload('b', source(total), (sent) => progress.push(sent));
    expect(ranges(calls)).toEqual([
      `bytes 0-${CHUNK_BYTES - 1}/${total}`,
      `bytes ${CHUNK_BYTES}-${total - 1}/${total}`,
    ]);
    expect(progress).toEqual([CHUNK_BYTES, total]);
  });

  it('after a broken connection asks what arrived and goes on from there', async () => {
    const { drive, calls } = fake(
      session,
      new Error('cut'),
      answer(503),
      answer(308, '', { range: 'bytes=0-3' }),
      done,
    );
    await drive.upload('b', source(10));
    expect(ranges(calls)).toEqual(['bytes 0-9/10', 'bytes */10', 'bytes */10', 'bytes 4-9/10']);
  });

  it('gives up after repeated failures', async () => {
    const { drive } = fake(session, ...Array.from({ length: 5 }, () => answer(500)));
    await expect(drive.upload('b', source(10))).rejects.toMatchObject({ status: 500 });
  });

  it('gives up when Drive never takes a byte', async () => {
    const { drive } = fake(session, ...Array.from({ length: 5 }, () => answer(308)));
    await expect(drive.upload('b', source(10))).rejects.toMatchObject({ code: 'drive' });
  });

  it('stops at once on a full Drive, and refuses an empty file', async () => {
    const { drive } = fake(session, answer(403, 'storageQuotaExceeded'));
    await expect(drive.upload('b', source(10))).rejects.toMatchObject({ code: 'full' });
    await expect(fake().drive.upload('b', source(0))).rejects.toMatchObject({ code: 'drive' });
  });
});

describe('remove and download', () => {
  it('deletes, and accepts a file that is already gone', async () => {
    const { drive, calls } = fake(answer(204), answer(404));
    await drive.remove('a/b');
    await drive.remove('a');
    expect(calls[0]).toMatchObject({ method: 'DELETE' });
    expect(calls[0].url).toMatch(/files\/a%2Fb$/);
  });

  it('gives the link and header after checking the file', async () => {
    const { drive } = fake(answer(200, { id: 'a' }));
    await expect(drive.downloadRequest('a')).resolves.toEqual({
      url: 'https://www.googleapis.com/drive/v3/files/a?alt=media',
      headers: { Authorization: 'Bearer token1' },
    });
    await expect(fake(answer(404)).drive.downloadRequest('a')).rejects.toMatchObject({
      status: 404,
    });
  });
});
