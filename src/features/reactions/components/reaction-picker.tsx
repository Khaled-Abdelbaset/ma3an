import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { haptic } from '@/lib/motion';

import { EMOJIS } from '../logic';

/** The row of emojis. The one I already chose is marked, and picking it again removes it. */
export function ReactionPicker({
  mine,
  onPick,
}: {
  mine: string | null;
  onPick: (emoji: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {EMOJIS.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityState={{ selected: mine === emoji }}
          accessibilityLabel={t(mine === emoji ? 'reaction.remove' : 'reaction.add', { emoji })}
          onPress={() => {
            haptic.tap();
            onPick(emoji);
          }}
          style={[styles.item, mine === emoji && { backgroundColor: theme.coupleSoft }]}
        >
          <AppText style={styles.emoji} maxFontSizeMultiplier={1.3}>
            {emoji}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  item: {
    minWidth: MinTarget,
    minHeight: MinTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26, lineHeight: 36 },
});
