import {
  EMPTY_HISTORY,
  parseHistory,
  RECENT_MAX,
  toggleFavorite,
  withRecent,
  type StickerHistory,
} from './history';

describe('sticker history', () => {
  it('moves a sent sticker to the front, once, and keeps the newest', () => {
    let history: StickerHistory = EMPTY_HISTORY;
    for (let i = 0; i < RECENT_MAX + 3; i++) history = withRecent(history, `noto/${i}`);
    history = withRecent(history, 'noto/10');
    expect(history.recent).toHaveLength(RECENT_MAX);
    expect(history.recent[0]).toBe('noto/10');
    expect(history.recent.filter((id) => id === 'noto/10')).toHaveLength(1);
  });

  it('adds and removes a favourite', () => {
    const on = toggleFavorite(EMPTY_HISTORY, 'noto/2764');
    expect(on.favorites).toEqual(['noto/2764']);
    expect(toggleFavorite(on, 'noto/2764').favorites).toEqual([]);
  });

  it('survives a restart and ignores broken storage', () => {
    const history = toggleFavorite(withRecent(EMPTY_HISTORY, 'a'), 'b');
    expect(parseHistory(JSON.stringify(history))).toEqual(history);
    expect(parseHistory(null)).toEqual(EMPTY_HISTORY);
    expect(parseHistory('{')).toEqual(EMPTY_HISTORY);
    expect(parseHistory('{"recent":[1,"a"],"favorites":{}}')).toEqual({
      recent: ['a'],
      favorites: [],
    });
  });
});
