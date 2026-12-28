import { useMemo } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText, Button, useDrawerScroll } from '@/components/ui';
import { MaxContentWidth, MinTarget, Spacing } from '@/constants/theme';
import { Cells } from '@/features/reactions/components/emoji-browser';
import { searchEmojis } from '@/features/reactions/search';
import { useRecentReactions } from '@/features/reactions/use-recent-reactions';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { haptic } from '@/lib/motion';

import { searchStickers } from '../stickers/online/words';
import { pickable } from '../stickers/photo';
import { useStickerHistory } from '../stickers/use-sticker-history';
import { usePhotoStickers } from '../stickers/use-photo-stickers';
import { useStickerPacks } from '../stickers/use-sticker-packs';
import { StickerCell } from './sticker-cell';
import { useSearchableStickers } from './sticker-library';

const COLUMNS = 4;

/**
 * One search over the emojis and the stickers: the emojis in a row to swipe along, the stickers
 * under them. Before anything is typed, the last used of each. Nothing typed leaves the phone.
 */
export function PanelSearch({
  spaceId,
  userId,
  query,
  onEmoji,
  onSticker,
}: {
  spaceId: string;
  userId: string;
  query: string;
  onEmoji: (emoji: string) => void;
  onSticker: (stickerId: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const typed = query.trim();
  const recent = useRecentReactions(userId);
  const { history, used, toggle } = useStickerHistory(userId);
  const photos = usePhotoStickers(spaceId);
  const { packs } = useStickerPacks();
  const shown = useMemo(() => packs.filter((p) => !p.hidden), [packs]);
  const { online, all } = useSearchableStickers(shown);
  const emojis = useMemo(
    () => (typed ? searchEmojis(typed) : recent.recent),
    [typed, recent.recent],
  );
  const stickers = useMemo(() => {
    if (typed) return searchStickers(all, typed, null).map((s) => s.id);
    const packIds = new Set(shown.flatMap((p) => p.stickers.map((s) => s.id)));
    return pickable(history.recent, photos.live, packIds);
  }, [typed, all, shown, history.recent, photos.live]);
  const cellWidth = Math.floor(Math.min(width, MaxContentWidth) / COLUMNS);
  const scroll = useDrawerScroll(`search-${typed}`);

  function pickEmoji(emoji: string) {
    haptic.tap();
    recent.used(emoji);
    onEmoji(emoji);
  }

  function pickSticker(id: string) {
    used(id);
    onSticker(id);
  }

  const heading = (title: string) => (
    <AppText
      variant="label"
      color="textSecondary"
      accessibilityRole="header"
      style={styles.heading}
    >
      {title}
    </AppText>
  );
  const loading = typed !== '' && online.isPending;

  return (
    <FlatList
      {...scroll}
      // A new list for a new search, so it starts at the top.
      key={typed}
      data={stickers}
      numColumns={COLUMNS}
      keyExtractor={(id) => id}
      initialNumToRender={8}
      windowSize={5}
      keyboardShouldPersistTaps="handled"
      style={styles.list}
      ListHeaderComponent={
        <View>
          {emojis.length > 0 ? (
            <>
              {heading(t('panel.emoji'))}
              <FlatList
                horizontal
                data={emojis}
                keyExtractor={(emoji) => emoji}
                initialNumToRender={10}
                windowSize={5}
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                renderItem={({ item }) => (
                  <View style={styles.emoji}>
                    <Cells emojis={[item]} columns={1} onPick={pickEmoji} />
                  </View>
                )}
              />
            </>
          ) : null}
          {stickers.length > 0 || typed ? heading(t('panel.stickers')) : null}
        </View>
      }
      renderItem={({ item }) => (
        <StickerCell
          id={item}
          width={cellWidth}
          favorite={history.favorites.includes(item)}
          onPick={pickSticker}
          onHold={toggle}
        />
      )}
      ListEmptyComponent={
        !typed || (online.isError && !online.data) ? undefined : loading ? (
          <ActivityIndicator
            color={theme.primary}
            accessibilityLabel={t('polish.loading')}
            style={styles.note}
          />
        ) : (
          <AppText color="textSecondary" style={styles.note}>
            {t('sticker.library.none')}
          </AppText>
        )
      }
      ListFooterComponent={
        typed && online.isError && !online.data ? (
          <View style={styles.failed}>
            <AppText color="textSecondary" style={styles.note}>
              {t('sticker.library.failed')}
            </AppText>
            <Button
              title={t('common.retry')}
              variant="ghost"
              size="md"
              onPress={() => void online.refetch()}
            />
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  heading: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  emoji: { width: MinTarget },
  failed: { gap: Spacing.two },
  note: { textAlign: 'center', padding: Spacing.four },
});
