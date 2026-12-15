import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';

import { loadMyProfile } from './api';

/** My profile name from the `profiles` row (null until loaded). Reloads when the screen mounts. */
export function useMyProfileName(): string | null {
  const { session } = useSession();
  const userId = session?.user.id;
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadMyProfile(userId).then((result) => {
      if (!cancelled && result.error === null) setName(result.data.name);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return name;
}
