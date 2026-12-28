import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  AppText,
  Banner,
  Button,
  Chip,
  Dialog,
  Icon,
  SegmentedControl,
  useDrawer,
  useDrawerScroll,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { PRESETS, type PresetId } from '@/features/status/logic';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { StickerMaker } from '../../../../modules/sticker-maker';
import { BUILTIN_STICKERS } from '../stickers/catalog';
import { photoStickerId, pickable } from '../stickers/photo';
import { StickerSpace } from '../stickers/space-context';
import { STATUS_STICKERS } from '../stickers/status-catalog';
import { usePhotoStickers } from '../stickers/use-photo-stickers';
import { useStickerPacks } from '../stickers/use-sticker-packs';
import { useStickerHistory } from '../stickers/use-sticker-history';
import { Appear } from './smooth';
import { ART, CELL, StickerCell } from './sticker-cell';
import { StickerLibrary } from './sticker-library';

const COLUMNS = 4;
const EMOJI_IDS = BUILTIN_STICKERS.map((sticker) => sticker.id);
/** The chip of the bundled emoji; a server pack id can never be this. */
const EMOJI = 'noto';
/** The chip of the online library, shown in the same place as a pack. */
const LIBRARY = 'library';
const HEADING = 28;

type MoodRow = { key: string } & ({ preset: PresetId } | { ids: string[] });

/** Our own stickers as a heading for each status with its stickers under it. */
const MOOD_ROWS: MoodRow[] = PRESETS.flatMap(({ id }) => {
  const ids = STATUS_STICKERS.filter((s) => s.preset === id).map((s) => s.id);
  const rows = Array.from({ length: Math.ceil(ids.length / COLUMNS) }, (_, i) => ({
    key: `${id}-${i}`,
    ids: ids.slice(i * COLUMNS, (i + 1) * COLUMNS),
  }));
  return [{ key: id, preset: id }, ...rows];
});

const MOOD_OFFSETS = MOOD_ROWS.reduce<number[]>(
  (offsets, row) => [...offsets, offsets[offsets.length - 1] + ('preset' in row ? HEADING : CELL)],
  [0],
);

type Tab = 'recent' | 'favorite' | 'emoji' | 'photos';

/** The first tile of "our photos" when this build can make stickers. */
const MAKE = 'make';

type Props = {
  userId: string;
  onSend: (stickerId: string) => void;
  onClose: () => void;
  /**
   * Choosing one for something other than the chat (a secret): nothing is added to the recent
   * list and there is no "make a sticker" tile.
   */
  picking?: boolean;
};

/**
 * The stickers: recent, favourite, the packs (ours grouped by status first, and the online
 * library to search) and photo stickers, four to a row. It fills the space it is given. A long
 * press marks a favourite. The back button leaves the library, then closes the panel, not the
 * Room.
 */
export function StickerTray({ userId, onSend, onClose, picking = false }: Props) {
  const theme = useTheme();
  const { t, language } = useTranslation();
  const { width } = useWindowDimensions();
  const { history, loaded, used, toggle } = useStickerHistory(userId);
  const [chosen, setChosen] = useState<Tab | null>(null);
  // Recent first, but a new person has none, so they start on the whole list.
  const tab = chosen ?? (history.recent.length > 0 ? 'recent' : 'emoji');
  // The recent ones keep their places while they are looked at: a pick must not move them
  // from under the finger. The new order shows the next time.
  const [recent, setRecent] = useState<string[] | null>(null);
  if (tab === 'recent' && loaded && recent === null) setRecent(history.recent);
  if (tab !== 'recent' && recent !== null) setRecent(null);
  const router = useRouter();
  const spaceId = useContext(StickerSpace) ?? '';
  const photos = usePhotoStickers(spaceId);
  const [held, setHeld] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  // Server packs: with an empty catalog the tab is just the bundled emoji.
  const { packs } = useStickerPacks();
  const shown = useMemo(() => packs.filter((p) => !p.hidden), [packs]);
  // Packs opens on the online search.
  const [packId, setPackId] = useState<string | null>(LIBRARY);
  const library = tab === 'emoji' && packId === LIBRARY;
  const { expand, searching } = useDrawer();
  // The library needs the room for its search and categories.
  useEffect(() => {
    if (library) expand();
  }, [library, expand]);
  const pack = shown.find((p) => p.id === packId);
  const moods = tab === 'emoji' && !pack && packId !== EMOJI && packId !== LIBRARY;
  const packIds = useMemo(
    () => new Set(shown.flatMap((p) => p.stickers.map((s) => s.id))),
    [shown],
  );
  const data = useMemo(() => {
    if (tab === 'emoji') return pack ? pack.stickers.map((s) => s.id) : EMOJI_IDS;
    if (tab === 'photos') return StickerMaker && !picking ? [MAKE, ...photos.ids] : photos.ids;
    const stored = tab === 'recent' ? (recent ?? history.recent) : history.favorites;
    return pickable(stored, photos.live, packIds);
  }, [tab, history, recent, photos.ids, photos.live, pack, packIds, picking]);
  const cellWidth = Math.floor(Math.min(width, MaxContentWidth) / COLUMNS);

  // Only while the Room is in front: under another screen it would swallow that screen's back.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (library) setPackId(null);
        else onClose();
        return true;
      });
      return () => sub.remove();
    }, [onClose, library]),
  );
  const scroll = useDrawerScroll(`${loaded}-${tab}-${packId ?? ''}`);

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
    if (!picking) used(id);
    onSend(id);
  }

  return (
    <View style={styles.tray}>
      {searching ? null : (
        <View style={styles.tabs}>
          <SegmentedControl<Tab>
            accessibilityLabel={t('sticker.tabs')}
            value={tab}
            onChange={setChosen}
            options={[
              { value: 'recent', label: t('sticker.tab.recent') },
              { value: 'favorite', label: t('sticker.tab.favorite') },
              { value: 'emoji', label: t('sticker.tab.packs') },
              { value: 'photos', label: t('sticker.tab.photos') },
            ]}
          />
        </View>
      )}
      {tab === 'emoji' && !searching ? (
        <ScrollView
          horizontal
          style={styles.packs}
          contentContainerStyle={styles.packsContent}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label={t('sticker.library.open')}
            selected={library}
            onPress={() => setPackId(LIBRARY)}
          />
          <Chip label={t('sticker.tab.moods')} selected={moods} onPress={() => setPackId(null)} />
          <Chip
            label={t('sticker.tab.emoji')}
            selected={packId === EMOJI}
            onPress={() => setPackId(EMOJI)}
          />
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
      <Appear key={`${loaded}-${tab}-${packId ?? ''}`} style={styles.list}>
        {!loaded ? null : library ? (
          <StickerLibrary
            packs={shown}
            favorites={history.favorites}
            onPick={pick}
            onToggleFavorite={toggle}
          />
        ) : moods ? (
          <FlatList
            {...scroll}
            key="moods"
            data={MOOD_ROWS}
            keyExtractor={(row) => row.key}
            getItemLayout={(_data, index) => ({
              length: MOOD_OFFSETS[index + 1] - MOOD_OFFSETS[index],
              offset: MOOD_OFFSETS[index],
              index,
            })}
            initialNumToRender={6}
            windowSize={5}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item: row }) =>
              'preset' in row ? (
                <AppText
                  accessibilityRole="header"
                  variant="label"
                  color="textSecondary"
                  numberOfLines={1}
                  style={styles.heading}
                >
                  {`${PRESETS.find((p) => p.id === row.preset)?.emoji} ${t(`mood.preset.${row.preset}`)}`}
                </AppText>
              ) : (
                <View style={styles.moodRow}>
                  {row.ids.map((id) => (
                    <StickerCell
                      key={id}
                      id={id}
                      width={cellWidth}
                      favorite={history.favorites.includes(id)}
                      onPick={pick}
                      onHold={hold}
                    />
                  ))}
                </View>
              )
            }
          />
        ) : (
          <FlatList
            {...scroll}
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
                  <View style={[styles.make, { backgroundColor: theme.pill }]}>
                    <Icon name="plus" size={28} color="primary" />
                  </View>
                </Pressable>
              ) : (
                <StickerCell
                  id={item}
                  width={cellWidth}
                  favorite={history.favorites.includes(item)}
                  onPick={pick}
                  onHold={hold}
                />
              )
            }
            ListEmptyComponent={
              tab === 'photos' && photos.loading ? (
                <ActivityIndicator
                  color={theme.primary}
                  accessibilityLabel={t('polish.loading')}
                  style={styles.empty}
                />
              ) : (
                <AppText color="textSecondary" style={styles.empty}>
                  {t(
                    tab === 'recent'
                      ? 'sticker.emptyRecent'
                      : tab === 'favorite'
                        ? 'sticker.emptyFavorite'
                        : 'sticker.emptyPhotos',
                  )}
                </AppText>
              )
            }
          />
        )}
      </Appear>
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
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  tabs: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  list: { flex: 1 },
  cell: { height: CELL, alignItems: 'center', justifyContent: 'center' },
  make: {
    width: ART,
    height: ART,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.xl,
  },
  packs: { flexGrow: 0 },
  packsContent: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  heading: { height: HEADING, paddingHorizontal: Spacing.three },
  moodRow: { height: CELL, flexDirection: 'row' },
  empty: { textAlign: 'center', padding: Spacing.four },
});
