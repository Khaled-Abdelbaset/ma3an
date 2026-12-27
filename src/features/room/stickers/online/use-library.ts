import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';

import { PROVIDERS } from './registry';

/** Every library's catalog, fetched when the library is first opened and kept on disk. */
export function useStickerLibrary() {
  return useQuery({
    queryKey: queryKeys.stickerLibrary(),
    queryFn: async () => (await Promise.all(PROVIDERS.map((p) => p.loadCatalog()))).flat(),
    ...cacheOptions('stickerLibrary'),
  });
}
