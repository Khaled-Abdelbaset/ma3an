import { AVATAR_LINK_TTL_MS, resolveAvatarLinks, type AvatarLinkCache } from './avatar-links';

describe('resolveAvatarLinks', () => {
  it('resolves each distinct value once and skips empty ones', async () => {
    const resolve = jest.fn(async (v: string) => `signed:${v}`);
    const out = await resolveAvatarLinks(
      ['a/1.jpg', 'a/1.jpg', null, '  ', undefined],
      resolve,
      new Map(),
    );
    expect(out).toEqual({ 'a/1.jpg': 'signed:a/1.jpg' });
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it('reuses a link until it is old, then asks again', async () => {
    const cache: AvatarLinkCache = new Map();
    const resolve = jest.fn(async () => 'u');
    await resolveAvatarLinks(['p'], resolve, cache, 1000);
    await resolveAvatarLinks(['p'], resolve, cache, 1000 + AVATAR_LINK_TTL_MS - 1);
    expect(resolve).toHaveBeenCalledTimes(1);
    await resolveAvatarLinks(['p'], resolve, cache, 1000 + AVATAR_LINK_TTL_MS);
    expect(resolve).toHaveBeenCalledTimes(2);
  });

  it('leaves a failed lookup out and retries it next time', async () => {
    const cache: AvatarLinkCache = new Map();
    const resolve = jest
      .fn<Promise<string | null>, [string]>()
      .mockResolvedValueOnce(null)
      .mockResolvedValue('ok');
    expect(await resolveAvatarLinks(['p'], resolve, cache, 5)).toEqual({});
    expect(await resolveAvatarLinks(['p'], resolve, cache, 5)).toEqual({ p: 'ok' });
  });

  it('passes a Google https link through the resolver as given', async () => {
    const link = 'https://lh3.googleusercontent.com/a/x';
    const out = await resolveAvatarLinks([link], async (v) => v, new Map());
    expect(out[link]).toBe(link);
  });
});
