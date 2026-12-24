import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { t } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';

import { loadConsents, saveConsent } from './api';
import { DEFAULT_CONSENTS, type ConsentFlag, type Consents } from './consents';

/**
 * My consent flags for the privacy centre, one entry kept in memory only (never on disk). A
 * switch shows its new value at once; the server answer replaces it, and on an error the entry
 * is reloaded from the server and the screen says so.
 */
export function useConsents() {
  const { session } = useSession();
  const myId = session?.user.id;
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const key = queryKeys.consents(myId ?? '');

  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const result = await loadConsents();
      if (result.error !== null) throw new Error(t('privacy.loadFailed'));
      return result.data;
    },
    enabled: !!myId,
    ...cacheOptions('consents'),
  });
  const { refetch } = query;

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const change = useCallback(
    async (flag: ConsentFlag, value: boolean): Promise<boolean> => {
      queryClient.setQueryData<Consents>(key, (current) => ({
        ...(current ?? DEFAULT_CONSENTS),
        [flag]: value,
      }));
      const result = await saveConsent(flag, value);
      if (result.error === null) {
        queryClient.setQueryData<Consents>(key, result.data);
        setActionError(null);
        return true;
      }
      setActionError(t('privacy.saveFailed'));
      await reload();
      return false;
    },
    [queryClient, key, reload],
  );

  return {
    consents: query.data ?? DEFAULT_CONSENTS,
    loaded: !query.isPending,
    /** The server really answered: unlike `loaded`, false after a failed first load. */
    ready: query.data !== undefined,
    error: actionError ?? (query.error ? query.error.message : null),
    reload,
    change,
  };
}
