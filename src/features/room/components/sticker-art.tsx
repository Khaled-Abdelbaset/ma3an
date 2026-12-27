import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useContext, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { builtinSticker } from '../stickers/catalog';
import { onlineSticker } from '../stickers/online/registry';
import { openedSticker, stickerLink } from '../stickers/photo-api';
import { PACK_BUCKET } from '../stickers/packs';
import { photoStickerId, STICKER_BUCKET, stickerPath } from '../stickers/photo';
import { StickerSpace } from '../stickers/space-context';
import { statusSticker } from '../stickers/status-catalog';
import { useStickerPacks } from '../stickers/use-sticker-packs';
import { StatusStickerArt } from './status-sticker-art';

type Props = {
  id: string;
  size: number;
  /** Our own drawn stickers move in the chat; the others are still pictures. */
  animate?: boolean;
  /** Shown inside a secret: a downloaded picture is not written to this phone's cache. */
  ephemeral?: boolean;
  /** The picture is on screen. */
  onReady?: () => void;
};

/** A file to fetch: one of ours in storage, or one of an online library. */
type Stored = { bucket: string; path: string } | { key: string; url: () => Promise<string | null> };

/**
 * Where a downloaded sticker's picture is: the copy already on this phone, else a signed link.
 * The image cache is keyed by bucket and path, so each phone downloads a sticker once and can
 * draw it offline afterwards.
 */
function useStoredSource(stored: Stored | null, ephemeral: boolean) {
  const cacheKey = !stored
    ? null
    : 'key' in stored
      ? stored.key
      : `${stored.bucket}/${stored.path}`;
  const { data } = useQuery({
    queryKey: queryKeys.photo(`${cacheKey}${ephemeral ? ':secret' : ''}`),
    queryFn: async () => {
      if ('key' in stored!) {
        const kept = await Image.getCachePathAsync(cacheKey!);
        return kept ? `file://${kept}` : await stored.url();
      }
      if (stored!.bucket === STICKER_BUCKET) {
        const [spaceId, file] = stored!.path.split('/');
        const opened = await openedSticker(spaceId, file.split('.')[0], ephemeral);
        if (opened) return opened;
      }
      const cached = await Image.getCachePathAsync(cacheKey!);
      return cached ? `file://${cached}` : unwrap(await stickerLink(stored!.bucket, stored!.path));
    },
    enabled: stored !== null,
    ...cacheOptions('photo'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return cacheKey && data ? { uri: data, cacheKey } : null;
}

/** The file behind an id that is not bundled, or null when this phone does not know it. */
function useStoredSticker(id: string, animated: boolean): Stored | null {
  const spaceId = useContext(StickerSpace);
  const photoId = photoStickerId(id);
  const online = onlineSticker(id);
  const fromPack =
    !online &&
    builtinSticker(id) === undefined &&
    statusSticker(id) === undefined &&
    photoId === null;
  const { byId, loaded, refetch } = useStickerPacks(fromPack);
  const sticker = fromPack ? byId.get(id) : undefined;

  // My partner may have sent from a pack added after my copy of the catalog: look once.
  const unknown = fromPack && loaded && !sticker;
  useEffect(() => {
    if (unknown) void refetch({ cancelRefetch: false });
  }, [unknown, refetch]);

  if (online) {
    const { provider, name } = online;
    return {
      key: `online/${id}${animated ? '' : '/still'}`,
      url: () => provider.fileUrl(name, animated),
    };
  }
  if (photoId) {
    return spaceId ? { bucket: STICKER_BUCKET, path: stickerPath(spaceId, photoId) } : null;
  }
  return sticker ? { bucket: PACK_BUCKET, path: sticker.path } : null;
}

/**
 * The picture of a sticker id. The box keeps its size while loading, so the list does not jump.
 * A placeholder stands in while it downloads, and for an id that is unknown or not reachable.
 */
export function StickerArt({ id, size, animate, ephemeral, onReady }: Props) {
  const theme = useTheme();
  const builtin = builtinSticker(id);
  const stored = useStoredSource(useStoredSticker(id, !!animate), !!ephemeral);
  // A library that forbids keeping its files stays in memory.
  const keep = !ephemeral && (onlineSticker(id)?.provider.keepsOnDisk ?? true);
  const drawn = statusSticker(id);
  // A drawn one needs no loading.
  const isDrawn = drawn !== undefined;
  useEffect(() => {
    if (isDrawn) onReady?.();
  }, [isDrawn, onReady]);
  if (drawn) return <StatusStickerArt key={id} sticker={drawn} size={size} animate={animate} />;
  const source = builtin?.source ?? stored;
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
      cachePolicy={keep ? 'memory-disk' : 'memory'}
      onLoad={onReady}
      recyclingKey={id}
      transition={0}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg },
});
