import { useCallback, useEffect, useRef, useState } from 'react';

import { resolveBackground } from './appearance';
import { getAppearance, getPhotoUrl, subscribeToSpaceRow } from './api';
import type { SpaceAppearance } from './types';

/**
 * F17: a space's title and background, kept live: any member's change reaches every phone.
 * `photoUrl` is a signed link for the private photo, refetched whenever the path changes.
 */
export function useSpaceAppearance(spaceId: string) {
  const [appearance, setAppearance] = useState<SpaceAppearance | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    const result = await getAppearance(spaceId);
    if (result.error === null) {
      setAppearance(result.data);
      setError(null);
    } else {
      setError(result.error);
    }
  }, [spaceId]);

  useEffect(() => {
    const first = setTimeout(reload, 0);
    const unsubscribe = subscribeToSpaceRow(spaceId, () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(reload, 300);
    });
    return () => {
      clearTimeout(first);
      if (timer.current) clearTimeout(timer.current);
      unsubscribe();
    };
  }, [spaceId, reload]);

  const path = appearance?.path ?? null;
  useEffect(() => {
    let cancelled = false;
    if (path) {
      getPhotoUrl(path).then((url) => {
        if (!cancelled) setPhotoUrl(url);
      });
    }
    return () => {
      cancelled = true;
      setPhotoUrl(null);
    };
  }, [path]);

  const background = resolveBackground(appearance?.color, appearance?.path);
  return { appearance, background, photoUrl, error, reload };
}
