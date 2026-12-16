import { useCallback, useEffect, useRef, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { t } from '@/i18n';

import { loadConsents, saveConsent } from './api';
import { DEFAULT_CONSENTS, type ConsentFlag, type Consents } from './consents';

/**
 * My consent flags for the privacy centre. A switch shows its new value at once; the server
 * answer replaces it, and on an error the screen reloads from the server and says so.
 */
export function useConsents() {
  const { session } = useSession();
  const myId = session?.user.id;
  const [consents, setConsents] = useState<Consents>(DEFAULT_CONSENTS);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    if (!myId) return;
    const result = await loadConsents();
    if (!alive.current) return;
    if (result.error === null) {
      setConsents(result.data);
      setError(null);
    } else {
      setError(t('privacy.loadFailed'));
    }
    setLoaded(true);
  }, [myId]);

  useEffect(() => {
    alive.current = true;
    const first = setTimeout(reload, 0);
    return () => {
      alive.current = false;
      clearTimeout(first);
    };
  }, [reload]);

  const change = useCallback(
    async (flag: ConsentFlag, value: boolean) => {
      setConsents((current) => ({ ...current, [flag]: value }));
      const result = await saveConsent(flag, value);
      if (!alive.current) return;
      if (result.error === null) {
        setConsents(result.data);
        setError(null);
      } else {
        setError(t('privacy.saveFailed'));
        await reload();
      }
    },
    [reload],
  );

  return { consents, loaded, error, reload, change };
}
