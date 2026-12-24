import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, OfflineBanner, ScreenHeader } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { dayLabel } from '@/features/room/day-label';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import type { Message } from '../../types';
import { photoPath } from '../logic';
import { useMediaFile } from '../use-media-file';
import { usePhotos } from '../use-photos';
import { PhotoViewer } from './photo-viewer';

const COLUMNS = 3;

function Thumb({
  spaceId,
  message,
  onOpen,
}: {
  spaceId: string;
  message: Message;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const source = useMediaFile(message.item_id ? photoPath(spaceId, message.item_id, true) : null);
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={t('photos.a11y', {
        when: dayLabel(toLocalDateString(new Date(message.created_at))),
      })}
      onPress={onOpen}
      style={styles.cell}
    >
      <Image
        source={source}
        style={[styles.photo, { backgroundColor: theme.surfaceSoft }]}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={message.id}
      />
    </Pressable>
  );
}

/** MA3-322: the photos of our chat in a grid; a tap shows one full screen. */
export function PhotosScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { photos, loading, error, reload, loadMore } = usePhotos(spaceId);
  const [viewing, setViewing] = useState<string | null>(null);
  const full = useMediaFile(viewing ? photoPath(spaceId, viewing) : null);

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: theme.background, paddingTop: insets.top + Spacing.two },
      ]}
    >
      <View style={styles.top}>
        <ScreenHeader title={t('photos.title')} onBack={() => router.back()} />
        <OfflineBanner />
      </View>
      {loading ? (
        <ActivityIndicator color={theme.primary} accessibilityLabel={t('room.loading')} />
      ) : error && photos.length === 0 ? (
        <EmptyState
          icon="cloud-off-outline"
          title={t('photos.loadFailed')}
          actionLabel={t('common.retry')}
          onAction={reload}
        />
      ) : (
        <FlatList
          style={styles.body}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.three }]}
          data={photos}
          numColumns={COLUMNS}
          keyExtractor={(item) => item.id}
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
          ListEmptyComponent={
            <EmptyState
              icon="image-multiple-outline"
              title={t('photos.emptyTitle')}
              message={t('photos.emptyMessage')}
            />
          }
          renderItem={({ item }) => (
            <Thumb spaceId={spaceId} message={item} onOpen={() => setViewing(item.item_id)} />
          )}
        />
      )}
      <PhotoViewer source={viewing ? full : null} onClose={() => setViewing(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  body: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  list: { padding: Spacing.two },
  cell: { width: `${100 / COLUMNS}%`, aspectRatio: 1, padding: Spacing.half },
  photo: { flex: 1, borderRadius: Radius.lg },
});
