/**
 * The few Google Drive v3 calls a backup needs, on the hidden app folder (`appDataFolder`).
 * Everything that touches the phone or the network is passed in, so the protocol is tested as is.
 */
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

/** Resumable uploads go in pieces; each but the last must be a multiple of 256 KB. */
export const CHUNK_BYTES = 16 * 256 * 1024;

const MAX_RETRIES = 4;

export type DriveErrorCode = 'auth' | 'full' | 'network' | 'drive';

export class DriveError extends Error {
  constructor(
    readonly code: DriveErrorCode,
    readonly status?: number,
  ) {
    super(`drive:${code}${status ? `:${status}` : ''}`);
  }
}

export type DriveFile = { id: string; name: string; size: number; modifiedTime: string };

export type DriveResponse = {
  status: number;
  headers: { get: (name: string) => string | null };
  text: () => Promise<string>;
};

export type DriveDeps = {
  fetch: (
    url: string,
    init: { method: string; headers: Record<string, string>; body?: string | Uint8Array },
  ) => Promise<DriveResponse>;
  /** A valid access token. `stale` is one Google just refused: forget it and get another. */
  getToken: (stale?: string) => Promise<string>;
  sleep?: (ms: number) => Promise<void>;
};

/** What to upload, read piece by piece so a large backup is never whole in memory. */
export type DriveSource = {
  size: number;
  read: (offset: number, length: number) => Promise<Uint8Array>;
};

type RawFile = { id: string; name: string; size?: string; modifiedTime?: string };

const toFile = (raw: RawFile): DriveFile => ({
  id: raw.id,
  name: raw.name,
  size: Number(raw.size ?? 0),
  modifiedTime: raw.modifiedTime ?? '',
});

const FILE_FIELDS = 'id,name,size,modifiedTime';

const isTransient = (status: number) => status === 429 || status >= 500;

async function failure(response: DriveResponse): Promise<DriveError> {
  const body = await response.text().catch(() => '');
  if (response.status === 401 || body.includes('insufficientPermissions')) {
    return new DriveError('auth', response.status);
  }
  if (body.includes('storageQuotaExceeded')) return new DriveError('full', response.status);
  return new DriveError('drive', response.status);
}

export function createDrive(deps: DriveDeps) {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));

  async function send(
    url: string,
    method: string,
    headers: Record<string, string> = {},
    body?: string | Uint8Array,
  ): Promise<DriveResponse> {
    const call = async (token: string) => {
      try {
        return await deps.fetch(url, {
          method,
          headers: { ...headers, Authorization: `Bearer ${token}` },
          body,
        });
      } catch {
        throw new DriveError('network');
      }
    };
    const token = await deps.getToken();
    const response = await call(token);
    if (response.status !== 401) return response;
    return call(await deps.getToken(token));
  }

  /** Every file in the app folder, newest first. */
  async function list(): Promise<DriveFile[]> {
    const files: DriveFile[] = [];
    let page = '';
    do {
      const query =
        `spaces=appDataFolder&orderBy=modifiedTime%20desc&pageSize=100` +
        `&fields=${encodeURIComponent(`nextPageToken,files(${FILE_FIELDS})`)}` +
        (page ? `&pageToken=${encodeURIComponent(page)}` : '');
      const response = await send(`${FILES}?${query}`, 'GET');
      if (response.status !== 200) throw await failure(response);
      const data = JSON.parse(await response.text()) as {
        files?: RawFile[];
        nextPageToken?: string;
      };
      files.push(...(data.files ?? []).map(toFile));
      page = data.nextPageToken ?? '';
    } while (page);
    return files;
  }

  /** How many bytes Drive holds, from the `Range: bytes=0-N` header of a 308 answer. */
  const received = (response: DriveResponse) => {
    const end = /-(\d+)$/.exec(response.headers.get('range') ?? '')?.[1];
    return end === undefined ? 0 : Number(end) + 1;
  };

  /**
   * A new file, uploaded resumably: Drive creates it only when the last byte has arrived, so a
   * broken upload never replaces or shortens an older backup.
   */
  async function upload(
    name: string,
    source: DriveSource,
    onProgress?: (sent: number, total: number) => void,
  ): Promise<DriveFile> {
    const total = source.size;
    if (total <= 0) throw new DriveError('drive');
    const start = await send(
      `${UPLOAD}?uploadType=resumable&fields=${encodeURIComponent(FILE_FIELDS)}`,
      'POST',
      {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'application/octet-stream',
        'X-Upload-Content-Length': String(total),
      },
      JSON.stringify({ name, parents: ['appDataFolder'] }),
    );
    const session = start.headers.get('location');
    if (start.status !== 200 || !session) throw await failure(start);

    let offset = 0;
    let retries = 0;
    // After a failure, ask Drive what it has before sending more.
    let ask = false;
    for (;;) {
      let response: DriveResponse | null = null;
      try {
        if (ask) {
          response = await send(session, 'PUT', { 'Content-Range': `bytes */${total}` });
        } else {
          const piece = await source.read(offset, Math.min(CHUNK_BYTES, total - offset));
          const range = `bytes ${offset}-${offset + piece.length - 1}/${total}`;
          response = await send(session, 'PUT', { 'Content-Range': range }, piece);
        }
      } catch (e) {
        if (!(e instanceof DriveError) || e.code !== 'network' || retries >= MAX_RETRIES) throw e;
      }
      if (response?.status === 200 || response?.status === 201) {
        onProgress?.(total, total);
        return toFile(JSON.parse(await response.text()) as RawFile);
      }
      if (response?.status === 308) {
        const has = received(response);
        if (has > offset) retries = 0;
        else if (!ask && ++retries > MAX_RETRIES) throw new DriveError('drive', 308);
        offset = has;
        ask = false;
        onProgress?.(offset, total);
        continue;
      }
      if (response && (!isTransient(response.status) || retries >= MAX_RETRIES)) {
        throw await failure(response);
      }
      await sleep(1000 * 2 ** retries);
      retries += 1;
      ask = true;
    }
  }

  /** Deletes for good (the app folder has no bin). A file already gone counts as deleted. */
  async function remove(id: string): Promise<void> {
    const response = await send(`${FILES}/${encodeURIComponent(id)}`, 'DELETE');
    if (response.status === 204 || response.status === 200 || response.status === 404) return;
    throw await failure(response);
  }

  /**
   * The link and header to download a file with the phone's downloader, which streams to disk.
   * The metadata request first makes sure the file exists and the token is still good.
   */
  async function downloadRequest(id: string) {
    const url = `${FILES}/${encodeURIComponent(id)}`;
    const check = await send(`${url}?fields=id`, 'GET');
    if (check.status !== 200) throw await failure(check);
    return {
      url: `${url}?alt=media`,
      headers: { Authorization: `Bearer ${await deps.getToken()}` },
    };
  }

  return { list, upload, remove, downloadRequest };
}
