import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { toggleDelta } from '../logic';
import { displayName, memberStatuses, statusText, type PersonNames } from '../people';
import type { CheckinRow, HabitRow, MemberRow } from '../types';

const GREEN = '#2E9E5B';

/** A habit with my own state and a short summary of the others. Check: one tap. Counter: − / +. */
export function HabitCard({
  habit,
  mine,
  members,
  checkins,
  onBump,
  onEdit,
  onOpenMisbaha,
  userId,
  names,
  together = false,
}: {
  habit: HabitRow;
  mine: CheckinRow | undefined;
  members: MemberRow[];
  checkins: CheckinRow[];
  onBump: (habit: HabitRow, delta: number) => void;
  onEdit: () => void;
  onOpenMisbaha?: () => void;
  userId: string | undefined;
  names: PersonNames;
  /** Every counted member finished this habit today (derived, never stored). */
  together?: boolean;
}) {
  const theme = useTheme();
  const count = mine?.count ?? 0;
  const finished = mine?.completed_at != null;
  const statuses = memberStatuses(habit.id, members, checkins, userId);

  return (
    <ThemedView
      style={[
        styles.card,
        { backgroundColor: theme.backgroundElement },
        together && { borderColor: GREEN, borderWidth: 2 },
      ]}
    >
      <ThemedView style={styles.top}>
        <ThemedText type="default" style={styles.title}>
          {habit.title}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('habitCard.editLabel', { title: habit.title })}
          onPress={onEdit}
          hitSlop={8}
        >
          <ThemedText type="linkPrimary">{t('habitCard.edit')}</ThemedText>
        </Pressable>
      </ThemedView>

      {habit.kind === 'counter' ? (
        <ThemedView style={styles.counter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('habitCard.decrease')}
            disabled={count <= 0}
            onPress={() => onBump(habit, -1)}
            style={[
              styles.round,
              { backgroundColor: theme.backgroundSelected, opacity: count <= 0 ? 0.4 : 1 },
            ]}
          >
            <ThemedText type="subtitle">−</ThemedText>
          </Pressable>
          <ThemedText
            type="subtitle"
            style={[styles.count, finished && { color: GREEN }]}
            accessibilityLabel={t('habitCard.progress', { count, target: habit.target })}
          >
            {`${formatNumber(count)} / ${formatNumber(habit.target)}`}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('habitCard.increase')}
            disabled={count >= habit.target}
            onPress={() => onBump(habit, 1)}
            style={[
              styles.round,
              { backgroundColor: GREEN, opacity: count >= habit.target ? 0.4 : 1 },
            ]}
          >
            <ThemedText type="subtitle" style={styles.plus}>
              +
            </ThemedText>
          </Pressable>
        </ThemedView>
      ) : (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: finished }}
          accessibilityLabel={habit.title}
          onPress={() => onBump(habit, toggleDelta(count))}
          style={[
            styles.check,
            finished ? { backgroundColor: GREEN } : { backgroundColor: theme.backgroundSelected },
          ]}
        >
          <ThemedText style={finished ? styles.plus : undefined}>
            {finished ? t('habitCard.finished') : t('habitCard.markDone')}
          </ThemedText>
        </Pressable>
      )}

      {together ? (
        <ThemedText type="smallBold" style={{ color: GREEN }}>
          {members.length > 1 ? t('habitCard.togetherMany') : t('habitCard.togetherSolo')}
        </ThemedText>
      ) : null}

      {habit.kind === 'counter' && onOpenMisbaha ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t('habitCard.openMisbaha')}
          onPress={onOpenMisbaha}
        >
          <ThemedText type="linkPrimary">{t('habitCard.openMisbaha')}</ThemedText>
        </Pressable>
      ) : null}

      {members.length > 1 ? (
        <ThemedView style={styles.members}>
          {statuses.map((status) => (
            <ThemedView key={status.userId} style={styles.member}>
              <ThemedText type="small" style={styles.memberName}>
                {status.userId === userId ? t('common.you') : displayName(status.userId, names)}
              </ThemedText>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                style={status.finished ? { color: GREEN } : undefined}
              >
                {(status.finished ? '✓ ' : '') + statusText(status, habit)}
              </ThemedText>
            </ThemedView>
          ))}
        </ThemedView>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  title: { flex: 1 },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  count: { textAlign: 'center' },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  members: { gap: Spacing.one, backgroundColor: 'transparent' },
  member: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  memberName: { flex: 1 },
  plus: { color: '#ffffff' },
  check: { borderRadius: 12, paddingVertical: Spacing.two + 2, alignItems: 'center' },
});
