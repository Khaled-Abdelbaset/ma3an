import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, IconButton, type IconName } from '@/components/ui';
import { hitSlopFor, Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { PEN_COLORS } from '../palette';
import type { Tool } from './board-canvas';

const SWATCH = 32;

/** Pen and eraser, the colours, and undo of my own last stroke. */
export function BoardToolbar({
  tool,
  color,
  onTool,
  onColor,
  onUndo,
}: {
  tool: Tool;
  color: number;
  onTool: (tool: Tool) => void;
  onColor: (color: number) => void;
  /** Missing when there is nothing of mine to undo. */
  onUndo: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  const toolButton = (name: Tool, icon: IconName) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(`board.${name}`)}
      accessibilityState={{ selected: tool === name }}
      hitSlop={hitSlopFor(Sizes.iconButton)}
      onPress={() => onTool(name)}
      style={[styles.tool, tool === name && { backgroundColor: theme.coupleSoft }]}
    >
      <Icon name={icon} size={22} color={tool === name ? 'coupleText' : 'text'} />
    </Pressable>
  );

  return (
    <View style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      {toolButton('pen', 'pencil-outline')}
      {toolButton('eraser', 'eraser')}
      {PEN_COLORS.map((value, index) => {
        const selected = tool === 'pen' && color === index;
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={t(`board.color.${index as 0 | 1 | 2 | 3 | 4 | 5}`)}
            accessibilityState={{ selected }}
            hitSlop={hitSlopFor(SWATCH)}
            onPress={() => {
              onColor(index);
              onTool('pen');
            }}
            style={[styles.ring, { borderColor: selected ? theme.couple : 'transparent' }]}
          >
            <View style={[styles.swatch, { backgroundColor: value, borderColor: theme.border }]} />
          </Pressable>
        );
      })}
      <IconButton
        icon="undo"
        size={22}
        accessibilityLabel={t('board.undo')}
        disabled={!onUndo}
        onPress={() => onUndo?.()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    padding: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.pill,
  },
  tool: {
    width: Sizes.iconButton,
    height: Sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  ring: {
    width: SWATCH,
    height: SWATCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: Radius.pill,
  },
  swatch: { width: 22, height: 22, borderWidth: 1, borderRadius: Radius.pill },
});
