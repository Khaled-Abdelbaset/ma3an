import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { Pen } from '../logic';
import { BOARD, PEN_COLORS, QUICK_COLORS } from '../palette';
import { BoardButton } from './board-button';
import { Fold } from './fold';
import { PEN_ICONS } from './tool-panel';

const DOT = 40;

/**
 * The floating bar, foldable: the warm colour dots, and under them pen, eraser and undo of my
 * own last action. Folded, it is a small round button.
 */
export function ToolBar({
  erasing,
  pen,
  color,
  onPen,
  onEraser,
  onColor,
  onMoreColors,
  onUndo,
}: {
  erasing: boolean;
  pen: Pen;
  color: string;
  onPen: () => void;
  onEraser: () => void;
  onColor: (hex: string) => void;
  onMoreColors: () => void;
  /** Missing when there is nothing of mine to undo. */
  onUndo: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  return (
    <View style={[styles.bar, !open && styles.barClosed]}>
      <BoardButton
        label={t(open ? 'roomHome.fold' : 'roomHome.unfold')}
        onPress={() => setOpen(!open)}
        style={open ? styles.handle : undefined}
      >
        <Icon name={open ? 'chevron-down' : 'chevron-up'} size={18} color={BOARD.muted} />
      </BoardButton>
      <Fold open={open} sideways>
        <View style={styles.row}>
          {QUICK_COLORS.map((index) => (
            <BoardButton
              key={index}
              label={t(`board.color.${index}`)}
              selected={!erasing && color === PEN_COLORS[index]}
              onPress={() => onColor(PEN_COLORS[index])}
              style={styles.dot}
            >
              <View style={[styles.color, { backgroundColor: PEN_COLORS[index] }]} />
            </BoardButton>
          ))}
          <BoardButton
            icon="plus"
            label={t('board.addColor')}
            onPress={onMoreColors}
            style={styles.dot}
          />
        </View>
        <View style={styles.row}>
          <BoardButton
            icon={PEN_ICONS[pen]}
            label={t(`board.${pen}`)}
            selected={!erasing}
            onPress={onPen}
          />
          <BoardButton
            icon="eraser"
            label={t('board.eraser')}
            selected={erasing}
            onPress={onEraser}
          />
          <BoardButton
            icon="undo"
            label={t('board.undo')}
            disabled={!onUndo}
            onPress={() => onUndo?.()}
          />
        </View>
      </Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    paddingBottom: 2,
    backgroundColor: BOARD.panel,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.xl,
  },
  barClosed: { paddingHorizontal: 0, paddingBottom: 0, borderRadius: Radius.pill },
  // Short to look at; the slop keeps the touch area full.
  handle: { width: 64, minHeight: MinTarget / 2 + Spacing.two },
  row: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.one },
  // As wide as high, or the selected mark is an oval. The button's slop makes it a full target.
  dot: { minWidth: DOT, minHeight: DOT },
  color: { width: 20, height: 20, borderRadius: Radius.pill },
});
