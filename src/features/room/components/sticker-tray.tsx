import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { memo, useCallback, useContext, useMemo, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AppText, Banner, Button, Chip, Dialog, Icon, SegmentedControl } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { StickerMaker } from '../../../../modules/sticker-maker';
import { BUILTIN_STICKERS } from '../stickers/catalog';
import { photoStickerId, pickable } from '../stickers/photo';
import { StickerSpace } from '../stickers/space-context';
import { usePhotoStickers } from '../stickers/use-photo-stickers';
import { useStickerPacks } from '../stickers/use-sticker-packs';
import { useStickerName } from '../stickers/use-sticker-name';
import { useStickerHistory } from '../stickers/use-sticker-history';
import { StickerArt } from './sticker-art';

const COLUMNS = 4;
const ART = 64;
const CELL = 80;
const HEIGHT = 264;
const EMOJI_IDS = BUILTIN_STICKERS.map((sticker) => sticker.id);

type Tab = 'recent' | 'favorite' | 'emoji' | 'photos';

/** The first tile of "our photos" when this build can make stickers. */
const MAKE = 'make';

type CellProps = {
  id: string;
  width: number;
  favorite: boolean;
  onPick: (id: string) => void;
  /** Long press: mark a favourite, or for a photo sticker open its choices. */
  onHold: (id: string) => void;
};

const Cell = memo(function Cell({ id, width, favorite, onPick, onHold }: CellProps) {
  const { t } = useTranslation();
  const name = useStickerName(id);
  const holdLabel = photoStickerId(id)
    ? t('sticker.options')
    : t(favorite ? 'sticker.unfavorite' : 'sticker.favorite');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityActions={[{ name: 'longpress', label: holdLabel }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onHold(id);
      }}
      onPress={() => onPick(id)}
      onLongPress={() => onHold(id)}
      style={({ pressed }) => [styles.cell, { width }, pressed && styles.pressed]}
    >
      <StickerArt id={id} size={ART} />
      {favorite ? (
        <AppText variant="caption" style={styles.star}>
          ★
        </AppText>
      ) : null}
    </Pressable>
  );
});

type Props = {
  userId: string;
  onSend: (stickerId: string) => void;
  onClose: () => void;
};

/**
 * The sticker panel under the composer: recent, favourite and all stickers, four to a row. A
 * long press marks a favourite. The back button closes the panel, not the Room.
 */
export function StickerTray({ userId, onSend, onClose }: Props) {
  const theme = useTheme();
  const { t, language } = useTranslation();
  const { width } = useWindowDimensions();
  const { history, used, toggle } = useStickerHistory(userId);
  const [chosen, setChosen] = useState<Tab | null>(null);
  // Recent first, but a new person has none, so they start on the whole list.
  const tab = chosen ?? (history.recent.length > 0 ? 'recent' : 'emoji');
  const router = useRouter();
  const spaceId = useContext(StickerSpace) ?? '';
  const photos = usePhotoStickers(spaceId);
  const [held, setHeld] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  // Server packs: with an empty catalog the tab is just the bundled emoji.
  const { packs } = useStickerPacks();
  const shown = useMemo(() => packs.filter((p) => !p.hidden), [packs]);
  const [packId, setPackId] = useState<string | null>(null);
  const pack = shown.find((p) => p.id === packId);
  const packIds = useMemo(
    () => new Set(shown.flatMap((p) => p.stickers.map((s) => s.id))),
    [shown],
  );
  const data = useMemo(() => {
    if (tab === 'emoji') return pack ? pack.stickers.map((s) => s.id) : EMOJI_IDS;
    if (tab === 'photos') return StickerMaker ? [MAKE, ...photos.ids] : photos.ids;
    const stored = tab === 'recent' ? history.recent : history.favorites;
    return pickable(stored, photos.live, packIds);
  }, [tab, history, photos.ids, photos.live, pack, packIds]);
  const cellWidth = Math.floor(Math.min(width, MaxContentWidth) / COLUMNS);

  // Only while the Room is in front: under another screen it would swallow that screen's back.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => sub.remove();
    }, [onClose]),
  );

  function hold(id: string) {
    if (!photoStickerId(id)) return toggle(id);
    setRemoveError(null);
    setHeld(id);
  }

  async function remove() {
    const stickerId = held && photoStickerId(held);
    if (!stickerId) return;
    const error = await photos.remove(stickerId);
    if (error) setRemoveError(error);
    else setHeld(null);
  }

  function pick(id: string) {
    used(id);
    onSend(id);
  }

  return (
    <View style={[styles.tray, { borderColor: theme.border }]}>
      <View style={styles.tabs}>
        <SegmentedControl<Tab>
          accessibilityLabel={t('sticker.tabs')}
          value={tab}
          onChange={setChosen}
          options={[
            { value: 'recent', label: t('sticker.tab.recent') },
            { value: 'favorite', label: t('sticker.tab.favorite') },
            {
              value: 'emoji',
              label: t(shown.length > 0 ? 'sticker.tab.packs' : 'sticker.tab.emoji'),
            },
            { value: 'photos', label: t('sticker.tab.photos') },
          ]}
        />
      </View>
      {tab === 'emoji' && shown.length > 0 ? (
        <ScrollView
          horizontal
          style={styles.packs}
          contentContainerStyle={styles.packsContent}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Chip label={t('sticker.tab.emoji')} selected={!pack} onPress={() => setPackId(null)} />
          {shown.map((p) => (
            <Chip
              key={p.id}
              label={language === 'ar' ? p.titleAr : p.titleEn}
              selected={p.id === packId}
              onPress={() => setPackId(p.id)}
            />
          ))}
        </ScrollView>
      ) : null}
      <FlatList
        key={`${tab}-${pack?.id ?? ''}`}
        data={data}
        numColumns={COLUMNS}
        keyExtractor={(id) => id}
        getItemLayout={(_data, index) => ({ length: CELL, offset: CELL * index, index })}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) =>
          item === MAKE ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('sticker.make.title')}
              onPress={() => router.push(`/spaces/${spaceId}/make-sticker` as Href)}
              style={[styles.cell, { width: cellWidth }]}
            >
              <View style={[styles.make, { borderColor: theme.border }]}>
                <Icon name="plus" size={28} color="primary" />
              </View>
            </Pressable>
          ) : (
            <Cell
              id={item}
              width={cellWidth}
              favorite={history.favorites.includes(item)}
              onPick={pick}
              onHold={hold}
            />
          )
        }
        ListEmptyComponent={
          <AppText color="textSecondary" style={styles.empty}>
            {t(
              tab === 'recent'
                ? 'sticker.emptyRecent'
                : tab === 'favorite'
                  ? 'sticker.emptyFavorite'
                  : 'sticker.emptyPhotos',
            )}
          </AppText>
        }
      />
      {tab === 'photos' && photos.error ? (
        <Button title={t('common.retry')} variant="ghost" size="md" onPress={photos.reload} />
      ) : null}
      <Dialog
        visible={held !== null}
        title={t('sticker.options')}
        message={t('sticker.removeHint')}
        onDismiss={() => setHeld(null)}
        actions={[
          {
            label: t(
              held && history.favorites.includes(held) ? 'sticker.unfavorite' : 'sticker.favorite',
            ),
            onPress: () => {
              if (held) toggle(held);
              setHeld(null);
            },
          },
          { label: t('sticker.remove'), variant: 'danger', onPress: () => void remove() },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setHeld(null) },
        ]}
      >
        {removeError ? <Banner tone="error" message={removeError} /> : null}
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    height: HEIGHT,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabs: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  cell: { height: CELL, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  make: {
    width: ART,
    height: ART,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.lg,
  },
  packs: { flexGrow: 0 },
  packsContent: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  star: { position: 'absolute', top: 0, end: Spacing.two },
  empty: { textAlign: 'center', padding: Spacing.four },
});
