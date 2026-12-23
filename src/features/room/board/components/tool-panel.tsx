import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { ERASER_SIZES, PEN_SIZES, PENS, type Pen } from '../logic';
import { BOARD, PEN_COLORS } from '../palette';
import { BoardButton } from './board-button';
import { ColorPicker } from './color-picker';

export const PEN_ICONS: Record<Pen, IconName> = {
  pen: 'fountain-pen-tip',
  brush: 'brush',
  marker: 'marker',
  glow: 'creation',
};

/** How big each of the five sizes looks in the panel. */
const DOTS = [6, 10, 15, 21, 28];

function Sizes({
  sizes,
  size,
  color,
  onSize,
}: {
  sizes: number[];
  size: number;
  /** Missing for the eraser, drawn as rings. */
  color?: string;
  onSize: (size: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {sizes.map((value, index) => (
        <BoardButton
          key={value}
          label={t('board.size', { n: formatNumber(index + 1) })}
          selected={size === index}
          onPress={() => onSize(index)}
        >
          <View
            style={[
              styles.dot,
              { width: DOTS[index], height: DOTS[index] },
              color ? { backgroundColor: color } : styles.ring,
            ]}
          />
        </BoardButton>
      ))}
    </View>
  );
}

/** The pen's type, size and colour. `+` turns it into the colour picker. */
export function PenPanel({
  pen,
  size,
  color,
  saved,
  onPen,
  onSize,
  onColor,
  onSaveColor,
}: {
  pen: Pen;
  size: number;
  color: string;
  saved: string[];
  onPen: (pen: Pen) => void;
  onSize: (size: number) => void;
  onColor: (hex: string) => void;
  onSaveColor: (hex: string) => void;
}) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);

  if (picking) {
    return (
      <View style={styles.panel}>
        <ColorPicker
          onUse={(hex) => {
            onSaveColor(hex);
            onColor(hex);
            setPicking(false);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        {PENS.map((type) => (
          <BoardButton
            key={type}
            label={t(`board.${type}`)}
            selected={pen === type}
            onPress={() => onPen(type)}
            style={styles.type}
          >
            <Icon
              name={PEN_ICONS[type]}
              size={24}
              color={pen === type ? BOARD.accent : BOARD.text}
            />
            <AppText
              variant="caption"
              numberOfLines={1}
              style={pen === type ? styles.accent : styles.muted}
            >
              {t(`board.${type}`)}
            </AppText>
          </BoardButton>
        ))}
      </View>
      <Sizes sizes={PEN_SIZES} size={size} color={color} onSize={onSize} />
      <View style={styles.row}>
        {[...PEN_COLORS, ...saved].map((value, index) => (
          <BoardButton
            key={value}
            label={
              index < PEN_COLORS.length
                ? t(`board.color.${index as 0 | 1 | 2 | 3 | 4 | 5}`)
                : t('board.myColor', { code: value })
            }
            onPress={() => onColor(value)}
          >
            <View style={[styles.swatchRing, color === value && styles.chosen]}>
              <View style={[styles.swatch, { backgroundColor: value }]} />
            </View>
          </BoardButton>
        ))}
        <BoardButton icon="plus" label={t('board.addColor')} onPress={() => setPicking(true)} />
      </View>
    </View>
  );
}

export function EraserPanel({
  size,
  onSize,
  onClear,
}: {
  size: number;
  onSize: (size: number) => void;
  /** Missing on an empty board. */
  onClear: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.panel}>
      <Sizes sizes={ERASER_SIZES} size={size} onSize={onSize} />
      <BoardButton
        label={t('board.clear')}
        disabled={!onClear}
        onPress={() => onClear?.()}
        style={styles.clear}
      >
        <Icon name="delete-outline" size={20} color={BOARD.muted} />
        <AppText variant="label" style={styles.muted}>
          {t('board.clear')}
        </AppText>
      </BoardButton>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: '100%',
    gap: Spacing.two,
    padding: Spacing.snug,
    backgroundColor: BOARD.panel,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.lg,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  type: { flex: 1, gap: Spacing.half, paddingVertical: Spacing.one, borderRadius: Radius.md },
  accent: { color: BOARD.accent },
  muted: { color: BOARD.muted },
  dot: { borderRadius: Radius.pill },
  ring: { borderWidth: 2, borderColor: BOARD.text },
  swatchRing: {
    padding: 3,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: Radius.pill,
  },
  chosen: { borderColor: BOARD.accent },
  swatch: {
    width: 26,
    height: 26,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.pill,
  },
  clear: { flexDirection: 'row', gap: Spacing.two },
});
