import { fetch } from 'expo/fetch';

import { buildPreview } from './build';
import { shrinkPicture } from './picture';

jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));
jest.mock('./picture', () => ({ shrinkPicture: jest.fn() }));

const mockFetch = fetch as unknown as jest.Mock;

function answer(body: string, type: string, url: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { 'content-type': type, ...extra };
  const chunks = [new TextEncoder().encode(body)];
  return {
    ok: true,
    url,
    headers: { get: (name: string) => headers[name] ?? null },
    body: {
      getReader: () => ({
        read: async () => {
          const value = chunks.shift();
          return { done: !value, value };
        },
        cancel: async () => undefined,
      }),
    },
  };
}

const PAGE = '<head><title>T</title><meta property="og:image" content="/i.jpg"></head>';

beforeEach(() => jest.resetAllMocks());

it('makes a preview with a small picture, without cookies', async () => {
  mockFetch
    .mockResolvedValueOnce(answer(PAGE, 'text/html; charset=utf-8', 'https://a.com/x'))
    .mockResolvedValueOnce(answer('img', 'image/jpeg', 'https://a.com/i.jpg'));
  jest.mocked(shrinkPicture).mockResolvedValue({ image: 'QUJD', width: 4, height: 2 });

  expect(await buildPreview('https://a.com/x')).toEqual({
    v: 1,
    url: 'https://a.com/x',
    title: 'T',
    site: 'a.com',
    image: 'QUJD',
    width: 4,
    height: 2,
  });
  expect(mockFetch.mock.calls[0][1].credentials).toBe('omit');
});

it('asks nothing of the home network', async () => {
  expect(await buildPreview('http://192.168.1.1/')).toBeNull();
  expect(mockFetch).not.toHaveBeenCalled();
});

it('gives nothing for a redirect into the home network or for a file', async () => {
  mockFetch.mockResolvedValueOnce(answer(PAGE, 'text/html', 'http://10.0.0.1/'));
  expect(await buildPreview('https://a.com/x')).toBeNull();
  mockFetch.mockResolvedValueOnce(answer('%PDF', 'application/pdf', 'https://a.com/f'));
  expect(await buildPreview('https://a.com/f')).toBeNull();
});

it('leaves out a picture that says it is too big', async () => {
  mockFetch
    .mockResolvedValueOnce(answer(PAGE, 'text/html', 'https://a.com/x'))
    .mockResolvedValueOnce(
      answer('img', 'image/jpeg', 'https://a.com/i.jpg', { 'content-length': '99999999' }),
    );
  const preview = await buildPreview('https://a.com/x');
  expect(preview?.title).toBe('T');
  expect(preview?.image).toBeUndefined();
  expect(shrinkPicture).not.toHaveBeenCalled();
});

it('is quiet when the network fails', async () => {
  mockFetch.mockRejectedValue(new Error('offline'));
  expect(await buildPreview('https://a.com/x')).toBeNull();
});
