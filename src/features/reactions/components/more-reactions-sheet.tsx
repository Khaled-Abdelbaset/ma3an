import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { haptic } from '@/lib/motion';

import { REACTION_GROUPS } from '../catalog';
import { useRecentReactions } from '../use-recent-reactions';

/** Every reaction there is, in warm groups, the last used first. One tap reacts and closes. */
export function MoreReactionsSheet({
  visible,
  userId,
  mine,
  onPick,
  onClose,
}: {
  visible: boolean;
  userId: string;
  mine: string | null;
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { recent, used } = useRecentReactions(userId);
  const groups = [
    ...(recent.length > 0 ? [{ id: 'recent', emojis: recent }] : []),
    ...REACTION_GROUPS,
  ];
  return (
    <BottomSheet visible={visible} onDismiss={onClose} accessibilityLabel={t('reaction.moreTitle')}>
      <AppText variant="heading" accessibilityRole="header">
        {t('reaction.moreTitle')}
      </AppText>
      {groups.map((group) => (
        <View key={group.id} style={styles.group}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {t(`reaction.group.${group.id}` as MessageKey)}
          </AppText>
          <View style={styles.grid}>
            {group.emojis.map((emoji) => (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityState={{ selected: mine === emoji }}
                accessibilityLabel={t(mine === emoji ? 'reaction.remove' : 'reaction.add', {
                  emoji,
                })}
                onPress={() => {
                  haptic.tap();
                  if (mine !== emoji) used(emoji);
                  onPick(emoji);
                }}
                style={[styles.item, mine === emoji && { backgroundColor: theme.blush }]}
              >
                <AppText style={styles.emoji} maxFontSizeMultiplier={1.3}>
                  {emoji}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.one },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  item: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26, lineHeight: 36 },
});
