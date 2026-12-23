import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { builtinSticker } from '../stickers/catalog';
import { stickerLink } from '../stickers/photo-api';
import { photoStickerId, stickerPath } from '../stickers/photo';
import { StickerSpace } from '../stickers/space-context';

type Props = { id: string; size: number };

/**
 * Where a photo sticker's picture is: the copy already on this phone, else a signed link. The
 * image cache is keyed by the storage path, so each phone downloads a sticker once.
 */
function usePhotoSource(path: string | null) {
  const { data } = useQuery({
    queryKey: queryKeys.photo(`space-stickers/${path}`),
    queryFn: async () => {
      const cached = await Image.getCachePathAsync(path!);
      return cached ? `file://${cached}` : unwrap(await stickerLink(path!));
    },
    enabled: path !== null,
    ...cacheOptions('photo'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return path && data ? { uri: data, cacheKey: path } : null;
}

/**
 * The picture of a sticker id. The box keeps its size while loading, so the list does not jump.
 * An id this version of the app does not know shows a placeholder.
 */
export function StickerArt({ id, size }: Props) {
  const theme = useTheme();
  const spaceId = useContext(StickerSpace);
  const builtin = builtinSticker(id);
  const photoId = photoStickerId(id);
  const photo = usePhotoSource(spaceId && photoId ? stickerPath(spaceId, photoId) : null);
  const source = builtin?.source ?? photo;
  if (!source) {
    return (
      <View
        style={[
          styles.placeholder,
          { width: size, height: size, backgroundColor: theme.surfaceSoft },
        ]}
      >
        <Icon name="sticker-emoji" size={size / 3} color="textSecondary" />
      </View>
    );
  }
  return (
    <Image
      source={source}
      style={{ width: size, height: size }}
      contentFit="contain"
      cachePolicy="memory-disk"
      recyclingKey={id}
      transition={0}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg },
});
