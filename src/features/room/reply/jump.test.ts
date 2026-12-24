import type { Message } from '../types';
import { findOriginal, type Loaded } from './jump';

const message = (id: string, minute: number, extra: Partial<Message> = {}) =>
  ({
    id,
    created_at: `2026-12-24T10:${String(minute).padStart(2, '0')}:00+00:00`,
    deleted_at: null,
    ...extra,
  }) as Message;

const page = (messages: Message[], hasMore = true, failed = false): Loaded => ({
  messages,
  hasMore,
  failed,
});

const newest = message('c', 30);
const middle = message('b', 20);
const oldest = message('a', 10);

describe('findOriginal', () => {
  const ask = (input: Partial<Parameters<typeof findOriginal>[0]> = {}) => {
    const older = jest.fn(async () => page([newest, middle, oldest], false));
    return {
      older,
      result: findOriginal({
        id: 'a',
        target: undefined,
        hidden: [],
        current: page([newest]),
        older,
        ...input,
      }),
    };
  };

  it('loads nothing for a message that is already there', async () => {
    const { result, older } = ask({ id: 'c' });
    expect(await result).toBe('found');
    expect(older).not.toHaveBeenCalled();
  });

  it('loads older pages until the original shows up', async () => {
    const older = jest
      .fn<Promise<Loaded>, []>()
      .mockResolvedValueOnce(page([newest, middle]))
      .mockResolvedValueOnce(page([newest, middle, oldest], false));
    expect(await ask({ older }).result).toBe('found');
    expect(older).toHaveBeenCalledTimes(2);
  });

  it('says deleted for an unsent original, or one I deleted for me, without loading', async () => {
    const unsent = ask({ target: message('a', 10, { deleted_at: newest.created_at }) });
    const hidden = ask({ hidden: ['a'] });
    expect(await unsent.result).toBe('deleted');
    expect(await hidden.result).toBe('deleted');
    expect(unsent.older).not.toHaveBeenCalled();
    expect(hidden.older).not.toHaveBeenCalled();
  });

  it('says deleted when the loaded page shows it was unsent', async () => {
    const older = jest.fn(async () =>
      page([newest, message('a', 10, { deleted_at: newest.created_at })]),
    );
    expect(await ask({ older }).result).toBe('deleted');
  });

  it('stops once it has passed the time the original was written', async () => {
    const older = jest.fn(async () => page([newest, message('z', 5)]));
    expect(await ask({ target: oldest, older }).result).toBe('gone');
    expect(older).toHaveBeenCalledTimes(1);
  });

  it('stops at the start of the history', async () => {
    expect(await ask({ id: 'never' }).result).toBe('gone');
  });

  it('reports a page that could not be loaded', async () => {
    const older = jest.fn(async () => page([newest], true, true));
    expect(await ask({ older }).result).toBe('failed');
  });

  it('gives up after a few steps that bring nothing', async () => {
    const older = jest.fn(async () => page([newest]));
    expect(await ask({ older }).result).toBe('failed');
    expect(older).toHaveBeenCalledTimes(3);
  });
});
