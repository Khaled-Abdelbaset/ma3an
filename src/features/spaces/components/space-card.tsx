import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format';

import { SPACE_TYPE_INFO, hasMissingMembers, isInvitable, memberCountLabel } from '../logic';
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
          {SPACE_TYPE_INFO[space.type].label}
        </ThemedText>
      </ThemedView>
      <ThemedText type="small" themeColor="textSecondary">
        {memberCountLabel(space.memberCount, space.maxMembers)}
      </ThemedText>
      <ThemedText>
        {total === 0
          ? 'لا توجد مهام بعد'
          : `اليوم: ${formatNumber(done)} من ${formatNumber(total)}`}
      </ThemedText>
      {showInvite ? (
        <Pressable accessibilityRole="button" onPress={onInvite} hitSlop={8}>
          <ThemedText type="linkPrimary">دعوة أعضاء</ThemedText>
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
