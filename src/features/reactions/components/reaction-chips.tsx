import { useSoft } from '@/components/ui/soft';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { tally, type TargetReactions } from '../logic';

const HEIGHT = 30;

/**
 * The reactions under a message, both people's in one chip (V10-9). Tapping it only opens the
 * drawer that says who reacted; taking mine back happens there (V10-10).
 */
export function ReactionChips({
  reactions,
  partnerName,
  onOpen,
}: {
  reactions: TargetReactions;
  partnerName: string;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const soft = useSoft();
  const { mine, theirs } = reactions;
  const { total, emojis } = tally(reactions);
  if (total === 0) return null;
  const spoken = [
    theirs ? t('reaction.a11yTheirs', { name: partnerName, emoji: theirs }) : null,
    mine ? t('reaction.a11yMine', { emoji: mine }) : null,
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={t('reaction.openHint')}
        hitSlop={hitSlopFor(HEIGHT)}
        onPress={onOpen}
        style={[
          styles.chip,
          { backgroundColor: theme.surface, borderColor: theme.border },
          mine !== null && { borderColor: theme.couple },
          soft && { borderWidth: 0, backgroundColor: mine ? theme.blush : theme.pill },
        ]}
      >
        {emojis.map(({ emoji }) => (
          <AppText key={emoji} variant="caption">
            {emoji}
          </AppText>
        ))}
        {total > 1 ? (
          <AppText variant="caption" color="textSecondary">
            {t('reaction.number', { count: total })}
          </AppText>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  chip: {
    flexDirection: 'row',
    minHeight: HEIGHT,
    minWidth: HEIGHT + Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
});
