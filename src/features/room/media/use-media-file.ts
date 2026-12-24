import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';

import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { mediaLink } from './api';
import { MEDIA_BUCKET } from './logic';

/**
 * A private file: a signed link, remembered for 50 minutes. A photo already downloaded comes
 * from the image cache, keyed by its path, so viewing it again costs no download.
 */
export function useMediaFile(path: string | null) {
  const cacheKey = path ? `${MEDIA_BUCKET}/${path}` : null;
  const { data } = useQuery({
    queryKey: queryKeys.photo(`${cacheKey}`),
    queryFn: async () => {
      const cached = await Image.getCachePathAsync(cacheKey!);
      return cached ? `file://${cached}` : unwrap(await mediaLink(path!));
    },
    enabled: path !== null,
    ...cacheOptions('photo'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return cacheKey && data ? { uri: data, cacheKey } : null;
}
