import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { hasMissingMembers, isInvitable, memberCountLabel, spaceTypeLabel } from '../logic';
import type { SpaceSummary } from '../types';

export function SpaceCard({
  space,
  onOpen,
  onInvite,
}: {
  space: SpaceSummary;
  onOpen: () => void;
  onInvite: () => void;
}) {
  const theme = useTheme();
  const { done, total } = space.progress;
  const showInvite =
    isInvitable(space.type) && hasMissingMembers(space.memberCount, space.maxMembers);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={space.title}
      onPress={onOpen}
      style={[styles.card, { backgroundColor: theme.backgroundElement }]}
    >
      <ThemedView style={styles.row}>
        <ThemedText type="subtitle" style={styles.title} numberOfLines={1}>
          {space.title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {spaceTypeLabel(space.type)}
        </ThemedText>
      </ThemedView>
      <ThemedText type="small" themeColor="textSecondary">
        {memberCountLabel(space.memberCount, space.maxMembers)}
      </ThemedText>
      <ThemedText>
        {total === 0 ? t('space.card.noTasks') : t('space.card.today', { done, total })}
      </ThemedText>
      {showInvite ? (
        <Pressable accessibilityRole="button" onPress={onInvite} hitSlop={8}>
          <ThemedText type="linkPrimary">{t('space.card.invite')}</ThemedText>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'transparent',
    gap: Spacing.two,
  },
  title: { flex: 1, fontSize: 22, lineHeight: 30 },
});
