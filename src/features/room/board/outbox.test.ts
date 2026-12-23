import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { isPersistable } from '@/lib/query/policy';

import { drawStroke, eraseStrokes } from './api';
import type { Stroke, StrokeRow } from './logic';
import { draw, erase, retryFailed, type PendingStroke } from './outbox';

jest.mock('./api', () => ({ drawStroke: jest.fn(), eraseStrokes: jest.fn() }));
const drawMock = jest.mocked(drawStroke);
const eraseMock = jest.mocked(eraseStrokes);

const row = (id: string, erased = false): StrokeRow => ({
  id,
  author_id: 'u',
  color: 0,
  rgb: null,
  tool: 'pen',
  size: 2,
  points: erased ? null : [1, 1],
  created_at: '2026-12-24T10:00:00+00:00',
  erased_at: erased ? '2026-12-24T10:01:00+00:00' : null,
});

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const board = { client, userId: 'u', spaceId: 's' };
  const saved = () => client.getQueryData<Stroke[]>(queryKeys.boardStrokes('u', 's')) ?? [];
  const pending = () =>
    client.getQueryData<PendingStroke[]>(queryKeys.boardPending('u', 's')) ?? [];
  const hiding = () => client.getQueryData<string[]>(queryKeys.boardHiding('u', 's')) ?? [];
  return { board, saved, pending, hiding };
}

const drawn = { tool: 'pen', size: 2, color: 0, rgb: null, points: [1, 1] } as const;
const put = () => ({ ...drawn, points: [...drawn.points] });

const saves = () =>
  drawMock.mockImplementation(async (_space, stroke) => ({ data: row(stroke.id), error: null }));

beforeEach(() => {
  drawMock.mockReset();
  eraseMock.mockReset();
});

describe('board outbox', () => {
  it('shows a stroke at once, then moves it to the saved ones', async () => {
    const { board, saved, pending } = setup();
    saves();
    const done = draw(board, put());
    expect(pending()).toHaveLength(1);
    await done;
    expect(pending()).toEqual([]);
    expect(saved()).toHaveLength(1);
  });

  it('keeps a stroke that could not be saved, and saves it again with the same id', async () => {
    const { board, saved, pending } = setup();
    drawMock.mockResolvedValueOnce({ data: null, error: 'offline' });
    await draw(board, put());
    const [kept] = pending();
    expect(kept.failed).toBe('offline');
    saves();
    await retryFailed(board);
    expect(pending()).toEqual([]);
    expect(saved().map((s) => s.id)).toEqual([kept.id]);
  });

  it('erases a stroke only after it was saved', async () => {
    const { board, saved, hiding } = setup();
    const calls: string[] = [];
    let release = () => {};
    drawMock.mockImplementation(async (_space, stroke) => {
      await new Promise<void>((resolve) => (release = resolve));
      calls.push('draw');
      return { data: row(stroke.id), error: null };
    });
    eraseMock.mockImplementation(async (_space, ids) => {
      calls.push('erase');
      return { data: ids.map((id) => row(id, true)), error: null };
    });
    const drawing = draw(board, put());
    await Promise.resolve();
    await Promise.resolve();
    const id = drawMock.mock.calls[0][1].id;
    const erasing = erase(board, [id]);
    expect(hiding()).toEqual([id]);
    release();
    await Promise.all([drawing, erasing]);
    expect(calls).toEqual(['draw', 'erase']);
    expect(saved()[0].erased).toBe(true);
    expect(hiding()).toEqual([]);
  });

  it('shows the strokes again when the erase fails', async () => {
    const { board, saved, hiding } = setup();
    saves();
    await draw(board, put());
    eraseMock.mockResolvedValue({ data: null, error: 'offline' });
    await expect(erase(board, [saved()[0].id])).resolves.toBe('offline');
    expect(hiding()).toEqual([]);
    expect(saved()[0].erased).toBe(false);
  });

  it('never writes the board to disk', () => {
    for (const queryKey of [
      queryKeys.boardStrokes('u', 's'),
      queryKeys.boardPending('u', 's'),
      queryKeys.boardHiding('u', 's'),
    ]) {
      expect(isPersistable({ queryKey })).toBe(false);
    }
  });
});
