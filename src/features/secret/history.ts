/** MA3-322 (V6-7): the history as tabs and months, without React or the network. */
import { isSealed, type Secret } from './logic';

export type HistoryTab = 'all' | 'mine' | 'theirs';

export type HistoryRow =
  | { type: 'secret'; key: string; secret: Secret }
  /** `month` is `YYYY-MM` on this phone. */
  | { type: 'month'; key: string; month: string; count: number; open: boolean };

function monthOf(at: string): string {
  const date = new Date(at);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * The rows of one tab. Sealed ones stay on top, outside the months, so one that can still be taken
 * back is never folded away. The rest go under the month they were opened in (sent, for one never
 * opened). Only the newest month is open until `toggled` says otherwise.
 *
 * `history` comes sorted from `splitSecrets`: sealed first, then the latest.
 */
export function historyRows(
  history: Secret[],
  myId: string,
  tab: HistoryTab,
  toggled: Readonly<Record<string, boolean>>,
): HistoryRow[] {
  const rows: HistoryRow[] = [];
  const months = new Map<string, Secret[]>();
  for (const secret of history) {
    if (tab !== 'all' && (secret.sender_id === myId) !== (tab === 'mine')) continue;
    if (isSealed(secret)) {
      rows.push({ type: 'secret', key: secret.id, secret });
      continue;
    }
    const month = monthOf(secret.opened_at ?? secret.sent_at);
    const list = months.get(month);
    if (list) list.push(secret);
    else months.set(month, [secret]);
  }
  [...months.keys()]
    .sort()
    .reverse()
    .forEach((month, index) => {
      const list = months.get(month)!;
      const open = toggled[month] ?? index === 0;
      rows.push({ type: 'month', key: `month-${month}`, month, count: list.length, open });
      if (!open) return;
      for (const secret of list) rows.push({ type: 'secret', key: secret.id, secret });
    });
  return rows;
}
