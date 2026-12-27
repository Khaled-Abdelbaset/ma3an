import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Chip, ScreenHeader, TextField } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { useStickerLibrary } from '../stickers/online/use-library';
import { normalise, searchStickers } from '../stickers/online/words';
import type { Pack } from '../stickers/packs';
import { CELL, StickerCell } from './sticker-cell';

const COLUMNS = 4;

/** The online library's own category names. */
const CATEGORIES: Record<string, MessageKey> = {
  'Smileys and emotions': 'sticker.category.smileys',
  People: 'sticker.category.people',
  'Animals and nature': 'sticker.category.animals',
  'Food and drink': 'sticker.category.food',
  'Travel and places': 'sticker.category.travel',
  'Activities and events': 'sticker.category.activities',
  Objects: 'sticker.category.objects',
  Symbols: 'sticker.category.symbols',
  Flags: 'sticker.category.flags',
};

type Props = {
  /** Our own server packs, searched and listed beside the online library. */
  packs: Pack[];
  favorites: string[];
  onPick: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
};

/** Every sticker we can fetch, with search and categories. Searching never leaves the phone. */
export function StickerLibrary({ packs, favorites, onPick, onToggleFavorite, onClose }: Props) {
  const theme = useTheme();
  const { t, language } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const online = useStickerLibrary();
  const [typed, setTyped] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const all = useMemo(
    () => [
      ...packs.flatMap((pack) =>
        pack.stickers.map((s) => ({
          id: s.id,
          category: `pack:${pack.id}`,
          words: normalise(`${s.labelAr} ${s.labelEn} ${pack.titleAr} ${pack.titleEn}`),
        })),
      ),
      ...(online.data ?? []),
    ],
    [packs, online.data],
  );
  const chips = useMemo(() => {
    const titles = new Map(
      packs.map((p) => [`pack:${p.id}`, language === 'ar' ? p.titleAr : p.titleEn]),
    );
    return [...new Set(all.map((s) => s.category))].filter(Boolean).map((key) => ({
      key,
      label: titles.get(key) ?? (CATEGORIES[key] ? t(CATEGORIES[key]) : key),
    }));
  }, [all, packs, language, t]);
  const found = useMemo(() => searchStickers(all, typed, category), [all, typed, category]);
  const cellWidth = Math.floor((Math.min(width, MaxContentWidth) - 2 * Spacing.three) / COLUMNS);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View
        style={[
          styles.screen,
          { backgroundColor: theme.background, paddingTop: insets.top + Spacing.two },
        ]}
      >
        <View style={styles.head}>
          <ScreenHeader title={t('sticker.library.title')} onBack={onClose} />
          <TextField
            label={t('sticker.library.search')}
            value={typed}
            onChangeText={setTyped}
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>
        <ScrollView
          horizontal
          style={styles.chips}
          contentContainerStyle={styles.chipsContent}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label={t('sticker.library.all')}
            selected={category === null}
            onPress={() => setCategory(null)}
          />
          {chips.map((chip) => (
            <Chip
              key={chip.key}
              label={chip.label}
              selected={category === chip.key}
              onPress={() => setCategory(chip.key)}
            />
          ))}
        </ScrollView>
        {online.isError && !online.data ? (
          <View style={styles.note}>
            <AppText color="textSecondary" style={styles.center}>
              {t('sticker.library.failed')}
            </AppText>
            <Button
              title={t('common.retry')}
              variant="ghost"
              size="md"
              onPress={() => void online.refetch()}
            />
          </View>
        ) : null}
        <FlatList
          // A new list for a new search, so it starts at the top.
          key={`${category}-${typed}`}
          data={found}
          numColumns={COLUMNS}
          keyExtractor={(s) => s.id}
          initialNumToRender={8}
          windowSize={5}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + Spacing.four }]}
          getItemLayout={(_data, index) => ({ length: CELL, offset: CELL * index, index })}
          renderItem={({ item }) => (
            <StickerCell
              id={item.id}
              width={cellWidth}
              favorite={favorites.includes(item.id)}
              onPick={onPick}
              onHold={onToggleFavorite}
            />
          )}
          ListEmptyComponent={
            online.isPending ? (
              <ActivityIndicator
                color={theme.primary}
                accessibilityLabel={t('polish.loading')}
                style={styles.note}
              />
            ) : online.data ? (
              <AppText color="textSecondary" style={[styles.note, styles.center]}>
                {t('sticker.library.none')}
              </AppText>
            ) : undefined
          }
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { paddingHorizontal: Spacing.three, gap: Spacing.two },
  chips: { flexGrow: 0 },
  chipsContent: { gap: Spacing.two, padding: Spacing.three },
  grid: {
    paddingHorizontal: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  note: { padding: Spacing.four, gap: Spacing.two },
  center: { textAlign: 'center' },
});
