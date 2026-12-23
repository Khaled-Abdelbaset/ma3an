import { memo, useEffect, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AppText, SegmentedControl } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { BUILTIN_STICKERS, builtinSticker } from '../stickers/catalog';
import { useStickerHistory } from '../stickers/use-sticker-history';
import { StickerArt } from './sticker-art';

const COLUMNS = 4;
const ART = 64;
const CELL = 80;
const HEIGHT = 264;
const EMOJI_IDS = BUILTIN_STICKERS.map((sticker) => sticker.id);

type Tab = 'recent' | 'favorite' | 'emoji';

type CellProps = {
  id: string;
  width: number;
  favorite: boolean;
  onPick: (id: string) => void;
  onToggle: (id: string) => void;
};

const Cell = memo(function Cell({ id, width, favorite, onPick, onToggle }: CellProps) {
  const { t } = useTranslation();
  const emoji = builtinSticker(id)?.emoji;
  const toggleLabel = t(favorite ? 'sticker.unfavorite' : 'sticker.favorite');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={emoji ? `${t('sticker.one')} ${emoji}` : t('sticker.one')}
      accessibilityActions={[{ name: 'longpress', label: toggleLabel }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onToggle(id);
      }}
      onPress={() => onPick(id)}
      onLongPress={() => onToggle(id)}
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
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { history, used, toggle } = useStickerHistory(userId);
  const [chosen, setChosen] = useState<Tab | null>(null);
  // Recent first, but a new person has none, so they start on the whole list.
  const tab = chosen ?? (history.recent.length > 0 ? 'recent' : 'emoji');
  const data = tab === 'emoji' ? EMOJI_IDS : tab === 'recent' ? history.recent : history.favorites;
  const cellWidth = Math.floor(Math.min(width, MaxContentWidth) / COLUMNS);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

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
            { value: 'emoji', label: t('sticker.tab.emoji') },
          ]}
        />
      </View>
      <FlatList
        key={tab}
        data={data}
        numColumns={COLUMNS}
        keyExtractor={(id) => id}
        getItemLayout={(_data, index) => ({ length: CELL, offset: CELL * index, index })}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Cell
            id={item}
            width={cellWidth}
            favorite={history.favorites.includes(item)}
            onPick={pick}
            onToggle={toggle}
          />
        )}
        ListEmptyComponent={
          <AppText color="textSecondary" style={styles.empty}>
            {t(tab === 'recent' ? 'sticker.emptyRecent' : 'sticker.emptyFavorite')}
          </AppText>
        }
      />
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
  star: { position: 'absolute', top: 0, end: Spacing.two },
  empty: { textAlign: 'center', padding: Spacing.four },
});
