import { historyRows, type HistoryRow } from './history';
import { splitSecrets, type Secret } from './logic';

const ME = 'me';
const THEM = 'them';

/** A local date, so the month is the same in every time zone. */
const on = (month: number, day: number, year = 2026) =>
  new Date(year, month - 1, day, 12).toISOString();

const secret = (id: string, sender: string, sent: string, opened: string | null): Secret => ({
  id,
  sender_id: sender,
  kind: 'text',
  seconds: null,
  sent_at: sent,
  opened_at: opened,
  wiped_at: null,
  taken_back_at: null,
});

const { history } = splitSecrets(
  [
    secret('sealed', ME, on(1, 1), null),
    secret('dec-mine', ME, on(12, 1), on(12, 2)),
    secret('dec-theirs', THEM, on(11, 30), on(12, 1)),
    secret('nov', THEM, on(11, 3), on(11, 4)),
    secret('last-year', ME, on(12, 5, 2025), on(12, 5, 2025)),
  ],
  ME,
  () => false,
  Date.parse(on(12, 26)),
);

const keys = (rows: HistoryRow[]) => rows.map((row) => row.key);

describe('historyRows', () => {
  it('keeps sealed ones on top and opens only the newest month', () => {
    expect(keys(historyRows(history, ME, 'all', {}))).toEqual([
      'sealed',
      'month-2026-12',
      'dec-mine',
      'dec-theirs',
      'month-2026-11',
      'month-2025-12',
    ]);
  });

  it('opens and folds the months that were tapped', () => {
    const rows = historyRows(history, ME, 'all', { '2026-12': false, '2025-12': true });
    expect(keys(rows)).toEqual([
      'sealed',
      'month-2026-12',
      'month-2026-11',
      'month-2025-12',
      'last-year',
    ]);
    expect(rows[1]).toMatchObject({ count: 2, open: false });
  });

  it('splits by sender, each with its own newest month open', () => {
    expect(keys(historyRows(history, ME, 'mine', {}))).toEqual([
      'sealed',
      'month-2026-12',
      'dec-mine',
      'month-2025-12',
    ]);
    expect(keys(historyRows(history, ME, 'theirs', {}))).toEqual([
      'month-2026-12',
      'dec-theirs',
      'month-2026-11',
    ]);
  });

  it('has no rows for an empty tab', () => {
    expect(historyRows([], ME, 'all', {})).toEqual([]);
  });
});
