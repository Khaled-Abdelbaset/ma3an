import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { photoStickerId } from '../stickers/photo';
import { useStickerName } from '../stickers/use-sticker-name';
import { StickerArt } from './sticker-art';

export const ART = 64;
export const CELL = 80;

type Props = {
  id: string;
  width: number;
  favorite: boolean;
  onPick: (id: string) => void;
  /** Long press: mark a favourite, or for a photo sticker open its choices. */
  onHold: (id: string) => void;
};

export const StickerCell = memo(function StickerCell({
  id,
  width,
  favorite,
  onPick,
  onHold,
}: Props) {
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

const styles = StyleSheet.create({
  cell: { height: CELL, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  star: { position: 'absolute', top: 0, end: Spacing.two },
});
