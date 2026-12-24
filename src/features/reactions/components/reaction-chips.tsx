import { useSoft } from '@/components/ui/soft';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import type { TargetReactions } from '../logic';

const HEIGHT = 30;

/** The reactions under a message. Tapping mine takes it back. */
export function ReactionChips({
  reactions,
  partnerName,
  onRemove,
}: {
  reactions: TargetReactions;
  partnerName: string;
  onRemove: (emoji: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { mine, theirs } = reactions;
  const soft = useSoft();
  if (!mine && !theirs) return null;
  const chip = [
    styles.chip,
    { backgroundColor: theme.surface, borderColor: theme.border },
    soft && { borderWidth: 0, backgroundColor: theme.pill },
  ];
  return (
    <View style={styles.row}>
      {theirs ? (
        <View
          accessible
          accessibilityLabel={t('reaction.a11yTheirs', { name: partnerName, emoji: theirs })}
          style={chip}
        >
          <AppText variant="caption">{theirs}</AppText>
        </View>
      ) : null}
      {mine ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reaction.remove', { emoji: mine })}
          hitSlop={hitSlopFor(HEIGHT)}
          onPress={() => onRemove(mine)}
          style={[chip, { borderColor: theme.couple }, soft && { backgroundColor: theme.blush }]}
        >
          <AppText variant="caption">{mine}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.one },
  chip: {
    minHeight: HEIGHT,
    minWidth: HEIGHT + Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
});
