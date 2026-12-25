import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { roomStore } from '../local';
import { fileMeta, keepSealedFile } from '../sealed/files';
import { mediaLink } from './api';
import { MEDIA_BUCKET } from './logic';

/**
 * A private file: the phone's own copy (PB2), else a signed link, remembered for 50 minutes and
 * kept for next time. A photo already downloaded also comes from the image cache, keyed by its
 * path, so viewing it again costs no download.
 */
export function useMediaFile(path: string | null) {
  const userId = useSession().session?.user.id ?? '';
  const cacheKey = path ? `${MEDIA_BUCKET}/${path}` : null;
  const { data } = useQuery({
    queryKey: queryKeys.photo(`${cacheKey}`),
    queryFn: async () => {
      // The path starts with the Room's id.
      const scope = { userId, spaceId: path!.split('/')[0] };
      const epoch = roomStore.epoch();
      const kept = await roomStore.fileUri(scope, cacheKey!);
      if (kept) return kept;
      // `<space>/<kind>/<id>.jpg`, with `_thumb` for the small picture.
      const fileName = path!.split('/').pop()!.split('.')[0];
      const variant = fileName.endsWith('_thumb') ? 'thumb' : 'main';
      const file = await fileMeta(scope, fileName.replace(/_thumb$/, ''));
      if (file) {
        return keepSealedFile(scope, cacheKey!, unwrap(await mediaLink(path!)), file, variant);
      }
      const cached = await Image.getCachePathAsync(cacheKey!);
      if (cached) return `file://${cached}`;
      const link = unwrap(await mediaLink(path!));
      void roomStore.saveFile(scope, cacheKey!, link, epoch);
      return link;
    },
    enabled: path !== null,
    ...cacheOptions('photo'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return cacheKey && data ? { uri: data, cacheKey } : null;
}
