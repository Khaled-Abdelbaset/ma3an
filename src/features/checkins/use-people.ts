import { useEffect, useState } from 'react';

import { loadPeople } from './api';
import type { PersonNames } from './people';

const EMPTY: PersonNames = { profiles: {}, nicknames: {} };

/** Names and my private nicknames for a space's members. Falls back to "عضو" while loading. */
export function usePeople(userIds: string[], myId: string | undefined): PersonNames {
  const [names, setNames] = useState<PersonNames>(EMPTY);
  const key = [...userIds].sort().join(',');

  useEffect(() => {
    if (!myId || key === '') return;
    let cancelled = false;
    loadPeople(key.split(','), myId).then((result) => {
      if (!cancelled && result.error === null) setNames(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [key, myId]);

  return names;
}
