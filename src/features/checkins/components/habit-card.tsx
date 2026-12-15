import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format';

import { membersDone, toggleDelta } from '../logic';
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
}: {
  habit: HabitRow;
  mine: CheckinRow | undefined;
  members: MemberRow[];
  checkins: CheckinRow[];
  onBump: (habit: HabitRow, delta: number) => void;
  onEdit: () => void;
  onOpenMisbaha?: () => void;
}) {
  const theme = useTheme();
  const count = mine?.count ?? 0;
  const finished = mine?.completed_at != null;
  const others = membersDone(habit.id, members, checkins);

  return (
    <ThemedView style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedView style={styles.top}>
        <ThemedText type="default" style={styles.title}>
          {habit.title}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`تعديل ${habit.title}`}
          onPress={onEdit}
          hitSlop={8}
        >
          <ThemedText type="linkPrimary">تعديل</ThemedText>
        </Pressable>
      </ThemedView>

      {habit.kind === 'counter' ? (
        <ThemedView style={styles.counter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="إنقاص واحد"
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
            accessibilityLabel={`${formatNumber(count)} من ${formatNumber(habit.target)}`}
          >
            {`${formatNumber(count)} / ${formatNumber(habit.target)}`}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="زيادة واحد"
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
            {finished ? '✓ تم' : 'علّم كمنجز'}
          </ThemedText>
        </Pressable>
      )}

      {habit.kind === 'counter' && onOpenMisbaha ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="فتح المسبحة"
          onPress={onOpenMisbaha}
        >
          <ThemedText type="linkPrimary">فتح المسبحة</ThemedText>
        </Pressable>
      ) : null}

      {members.length > 1 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {`أنهاها ${formatNumber(others.done)} من ${formatNumber(others.total)}`}
        </ThemedText>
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
  plus: { color: '#ffffff' },
  check: { borderRadius: 12, paddingVertical: Spacing.two + 2, alignItems: 'center' },
});
