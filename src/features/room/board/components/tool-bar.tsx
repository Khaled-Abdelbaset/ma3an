import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { Pen } from '../logic';
import { BOARD } from '../palette';
import { BoardButton } from './board-button';
import { PEN_ICONS } from './tool-panel';

/** The floating bar: pen, eraser, the current colour, and undo of my own last action. */
export function ToolBar({
  erasing,
  pen,
  color,
  onPen,
  onEraser,
  onColor,
  onUndo,
}: {
  erasing: boolean;
  pen: Pen;
  color: string;
  onPen: () => void;
  onEraser: () => void;
  onColor: () => void;
  /** Missing when there is nothing of mine to undo. */
  onUndo: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <BoardButton
        icon={PEN_ICONS[pen]}
        label={t(`board.${pen}`)}
        selected={!erasing}
        onPress={onPen}
      />
      <BoardButton icon="eraser" label={t('board.eraser')} selected={erasing} onPress={onEraser} />
      <BoardButton label={t('board.currentColor')} onPress={onColor}>
        <View style={[styles.color, { backgroundColor: color }]} />
      </BoardButton>
      <BoardButton
        icon="undo"
        label={t('board.undo')}
        disabled={!onUndo}
        onPress={() => onUndo?.()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    backgroundColor: BOARD.panel,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.pill,
  },
  color: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: BOARD.text,
    borderRadius: Radius.pill,
  },
});
