/** A sealed status row, opened into the columns it leaves empty. */
import { openRoomRow } from '@/features/room/sealed/room-seal';

import type { Status } from './types';

export type StatusValue = Pick<Status, 'preset_id' | 'emoji' | 'label'>;

export async function openStatuses(rows: Status[]): Promise<Status[]> {
  const open = await Promise.all(
    rows.map(async (row) => {
      if (!row.sealed) return row;
      const value = await openRoomRow<StatusValue>(
        row.space_id,
        'statuses',
        row.client_id ?? row.id,
        row,
      );
      // One this phone cannot open yet is left out, not shown as an empty mood.
      return value ? { ...row, ...value } : null;
    }),
  );
  return open.filter((row) => row !== null);
}
