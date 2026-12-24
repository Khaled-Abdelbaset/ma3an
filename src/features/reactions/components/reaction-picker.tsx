import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { haptic } from '@/lib/motion';

import { EMOJIS } from '../logic';

/** The row of emojis. The one I already chose is marked, and picking it again removes it. */
export function ReactionPicker({
  mine,
  onPick,
  onMore,
}: {
  mine: string | null;
  onPick: (emoji: string) => void;
  /** Adds a "+" at the end that opens the whole set. */
  onMore?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  // One of mine from the wider set is shown too, so it can be taken back here.
  const shown: readonly string[] =
    mine && !(EMOJIS as readonly string[]).includes(mine) ? [...EMOJIS.slice(0, -1), mine] : EMOJIS;
  return (
    <View style={styles.row}>
      {shown.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityState={{ selected: mine === emoji }}
          accessibilityLabel={t(mine === emoji ? 'reaction.remove' : 'reaction.add', { emoji })}
          onPress={() => {
            haptic.tap();
            onPick(emoji);
          }}
          style={[styles.item, mine === emoji && { backgroundColor: theme.blush }]}
        >
          <AppText style={styles.emoji} maxFontSizeMultiplier={1.3}>
            {emoji}
          </AppText>
        </Pressable>
      ))}
      {onMore ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reaction.more')}
          onPress={onMore}
          style={styles.item}
        >
          <View style={[styles.plus, { backgroundColor: theme.blush }]}>
            <Icon name="plus" size={20} color="onBlush" />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  item: {
    minWidth: MinTarget,
    minHeight: MinTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26, lineHeight: 36 },
  plus: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    margin: Spacing.half,
  },
});
