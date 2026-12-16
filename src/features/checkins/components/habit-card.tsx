import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card, Chip, Icon, ProgressRing } from '@/components/ui';
import { MinTarget, Motion, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { toggleDelta } from '../logic';
import { memberStatuses, type PersonNames } from '../people';
import { usePop } from '../use-pop';
import { useReducedMotion } from '../use-reduced-motion';
import type { CheckinRow, HabitRow, MemberRow } from '../types';
import { CheckCircle } from './check-button';
import { MemberStatusList } from './member-status';

/**
 * A habit with my own state and the others' under it. Check: the whole row is one big tap
 * target. Counter: a progress ring with a large + and a smaller −. Taps animate; the data flow
 * (optimistic bump, then bump_checkin) is unchanged.
 */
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
  waiting = false,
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
  /** Everyone counted finished, but a member who joined today does not count yet (MA3-270). */
  waiting?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const count = mine?.count ?? 0;
  const finished = mine?.completed_at != null;
  const statuses = memberStatuses(habit.id, members, checkins, userId);

  // A gentle swell once when the whole group becomes done on this habit.
  const [swell] = useState(() => new Animated.Value(1));
  const wasTogether = useRef(together);
  useEffect(() => {
    if (together && !wasTogether.current && !reduced) {
      Animated.sequence([
        Animated.timing(swell, { toValue: 1.025, duration: Motion.base, useNativeDriver: true }),
        Animated.spring(swell, { toValue: 1, friction: 6, useNativeDriver: true }),
      ]).start();
    }
    wasTogether.current = together;
  }, [together, reduced, swell]);

  const cardStyle = [
    finished && { backgroundColor: theme.successSoft },
    together && { borderColor: theme.success, borderWidth: 2 },
  ];

  return (
    <Animated.View style={{ transform: [{ scale: swell }] }}>
      <Card variant="elevated" style={[styles.card, ...cardStyle]}>
        {habit.kind === 'counter' ? (
          <CounterBody
            habit={habit}
            count={count}
            finished={finished}
            onBump={onBump}
            onEdit={onEdit}
          />
        ) : (
          <CheckBody
            habit={habit}
            finished={finished}
            count={count}
            onBump={onBump}
            onEdit={onEdit}
          />
        )}

        {habit.kind === 'counter' && onOpenMisbaha ? (
          <Chip label={t('habitCard.openMisbaha')} icon="counter" onPress={onOpenMisbaha} />
        ) : null}

        {together ? (
          <View style={styles.together}>
            <Icon name="check-all" size={18} color="success" />
            <AppText variant="label" color="success">
              {members.length > 1 ? t('habitCard.togetherMany') : t('habitCard.togetherSolo')}
            </AppText>
          </View>
        ) : null}

        {waiting ? (
          <View style={styles.together}>
            <Icon name="check" size={18} color="textSecondary" />
            <AppText variant="label" color="textSecondary">
              {t('habitCard.doneWaiting')}
            </AppText>
          </View>
        ) : null}

        {members.length > 1 ? (
          <MemberStatusList statuses={statuses} habit={habit} userId={userId} names={names} />
        ) : null}
      </Card>
    </Animated.View>
  );
}

type BodyProps = {
  habit: HabitRow;
  finished: boolean;
  count: number;
  onBump: (habit: HabitRow, delta: number) => void;
  onEdit: () => void;
};

function EditButton({ habit, onEdit }: { habit: HabitRow; onEdit: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('habitCard.editLabel', { title: habit.title })}
      onPress={onEdit}
      style={styles.edit}
    >
      <Icon name="pencil-outline" size={20} color="textSecondary" />
    </Pressable>
  );
}

function CheckBody({ habit, finished, count, onBump, onEdit }: BodyProps) {
  const { t } = useTranslation();
  const { scale, pressIn, pressOut } = usePop();
  return (
    <View style={styles.row}>
      <Animated.View style={[styles.grow, { transform: [{ scale }] }]}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: finished }}
          accessibilityLabel={t(finished ? 'todayUi.checkDone' : 'todayUi.checkTodo', {
            title: habit.title,
          })}
          onPress={() => onBump(habit, toggleDelta(count))}
          onPressIn={pressIn}
          onPressOut={pressOut}
          style={styles.checkRow}
        >
          <CheckCircle done={finished} size={44} />
          <AppText
            variant="heading"
            style={[styles.title, finished && styles.struck]}
            color={finished ? 'textSecondary' : 'text'}
          >
            {habit.title}
          </AppText>
        </Pressable>
      </Animated.View>
      <EditButton habit={habit} onEdit={onEdit} />
    </View>
  );
}

function CounterBody({ habit, count, finished, onBump, onEdit }: BodyProps) {
  const { t, formatNumber } = useTranslation();
  const theme = useTheme();
  const plus = usePop(1.1, 0.9);
  const minus = usePop(1.1, 0.9);
  const number = usePop(1.12, 1);
  const last = useRef(count);

  const { pop } = number;
  useEffect(() => {
    if (count !== last.current) pop();
    last.current = count;
  }, [count, pop]);

  const atMax = count >= habit.target;
  return (
    <>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.title}>
          {habit.title}
        </AppText>
        <EditButton habit={habit} onEdit={onEdit} />
      </View>
      <View style={styles.counterRow}>
        <ProgressRing
          progress={habit.target > 0 ? count / habit.target : 0}
          size={72}
          strokeWidth={8}
          color={finished ? theme.success : theme.primary}
          accessibilityLabel={t('habitCard.progress', { count, target: habit.target })}
        >
          <Animated.View style={{ transform: [{ scale: number.scale }] }}>
            <AppText variant="label" color={finished ? 'success' : 'text'}>
              {formatNumber(count)}
            </AppText>
          </Animated.View>
        </ProgressRing>
        <AppText variant="bodyStrong" color="textSecondary" style={styles.grow}>
          {`${formatNumber(count)} / ${formatNumber(habit.target)}`}
        </AppText>
        <Animated.View style={{ transform: [{ scale: minus.scale }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('habitCard.decrease')}
            disabled={count <= 0}
            onPress={() => onBump(habit, -1)}
            onPressIn={minus.pressIn}
            onPressOut={minus.pressOut}
            style={[
              styles.round,
              { backgroundColor: theme.backgroundSelected, opacity: count <= 0 ? 0.4 : 1 },
            ]}
          >
            <Icon name="minus" size={24} />
          </Pressable>
        </Animated.View>
        <Animated.View style={{ transform: [{ scale: plus.scale }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('habitCard.increase')}
            disabled={atMax}
            onPress={() => onBump(habit, 1)}
            onPressIn={plus.pressIn}
            onPressOut={plus.pressOut}
            style={[
              styles.round,
              styles.plus,
              { backgroundColor: theme.primary, opacity: atMax ? 0.4 : 1 },
            ]}
          >
            <Icon name="plus" size={30} color="onPrimary" />
          </Pressable>
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 64,
  },
  title: { flex: 1 },
  struck: { textDecorationLine: 'line-through' },
  edit: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: -Spacing.two,
  },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  round: {
    width: MinTarget + 4,
    height: MinTarget + 4,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { width: 64, height: 64, borderRadius: 32 },
  together: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
