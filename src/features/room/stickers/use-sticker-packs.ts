import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadStickerPacks } from './packs-api';
import { stickersById, toPacks, type Pack } from './packs';

const NO_PACKS: Pack[] = [];

/**
 * The server pack catalog, kept on disk so the tray and old messages draw offline. Until it has
 * loaded (or with an empty catalog) there are simply no packs.
 */
export function useStickerPacks(enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.stickerPacks(),
    queryFn: async () => unwrap(await loadStickerPacks()),
    enabled,
    ...cacheOptions('stickerPacks'),
  });
  return useMemo(() => {
    const packs = query.data ? toPacks(query.data) : NO_PACKS;
    return {
      packs,
      byId: stickersById(packs),
      loaded: query.data !== undefined,
      refetch: query.refetch,
    };
  }, [query.data, query.refetch]);
}
