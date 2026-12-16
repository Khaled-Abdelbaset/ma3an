import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, AvatarStack, ListRow, ProgressRing } from '@/components/ui';
import { Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { SpaceType } from '@/features/spaces/types';
import { formatNumber } from '@/lib/format';

import { membersDone, toggleDelta } from '../logic';
import { displayName, formatFinishTime, memberStatuses, type PersonNames } from '../people';
import { usePop } from '../use-pop';
import type { CheckinRow, HabitRow as Habit, MemberRow } from '../types';
import { CheckCircle } from './check-button';

/**
 * A habit as one 60dp row: my control at the start, the title, and the others at the end
 * (a couple: the partner's face with a tick and the finish time; a group: a stack of faces with
 * "3 of 5"). Everything else lives in the habit sheet that opens when the row is tapped.
 * The check is optimistic through `onBump`, which still ends in `bump_checkin`.
 */
export function HabitRow({
  habit,
  mine,
  members,
  checkins,
  spaceType,
  userId,
  names,
  together,
  waiting,
  onBump,
  onOpen,
  onOpenMisbaha,
}: {
  habit: Habit;
  mine: CheckinRow | undefined;
  members: MemberRow[];
  checkins: CheckinRow[];
  spaceType: SpaceType;
  userId: string | undefined;
  names: PersonNames;
  together: boolean;
  /** Everyone counted finished, but someone who joined today does not count yet (MA3-270). */
  waiting: boolean;
  onBump: (habit: Habit, delta: number) => void;
  onOpen: () => void;
  onOpenMisbaha?: () => void;
}) {
  const { t } = useTranslation();
  const count = mine?.count ?? 0;
  const finished = mine?.completed_at != null;
  const isCounter = habit.kind === 'counter';
  const statuses = memberStatuses(habit.id, members, checkins, userId);
  const others = statuses.filter((s) => s.userId !== userId);

  let subtitle: string | undefined;
  if (waiting) subtitle = t('habitCard.doneWaiting');
  else if (isCounter && count > 0) {
    subtitle = `${formatNumber(count)} / ${formatNumber(habit.target)}`;
  }

  const partner = spaceType === 'couple' ? others[0] : undefined;
  const faces = others.map((s) => ({
    name: displayName(s.userId, names),
    uri: names.avatars?.[s.userId],
    done: s.finished,
  }));
  const tally = membersDone(habit.id, members, checkins);

  const spoken = [
    habit.title,
    finished ? t('spaceR12.finishedState') : t('spaceR12.slippedState'),
    ...others.map((s) =>
      t('spaceR12.partnerState', {
        name: displayName(s.userId, names),
        state: s.finished ? t('spaceR12.finishedState') : t('spaceR12.slippedState'),
      }),
    ),
  ].join(', ');

  return (
    <ListRow
      title={habit.title}
      subtitle={subtitle}
      accent={together ? spaceType : undefined}
      onPress={onOpen}
      accessibilityLabel={`${t('spaceR12.habitOpen', { title: habit.title })}. ${spoken}`}
      leading={
        isCounter ? (
          <CounterControl
            habit={habit}
            count={count}
            finished={finished}
            onBump={onBump}
            onOpenMisbaha={onOpenMisbaha}
          />
        ) : (
          <CheckControl habit={habit} count={count} finished={finished} onBump={onBump} />
        )
      }
      trailing={
        partner ? (
          <View style={styles.partner}>
            {partner.finished && partner.completedAt ? (
              <AppText variant="caption" color="textSecondary">
                {formatFinishTime(partner.completedAt)}
              </AppText>
            ) : null}
            <Avatar
              name={displayName(partner.userId, names)}
              uri={names.avatars?.[partner.userId]}
              size={Sizes.partnerAvatar}
              done={partner.finished}
            />
          </View>
        ) : spaceType === 'group' && faces.length > 0 ? (
          <View style={styles.partner}>
            <AppText variant="caption" color="textSecondary">
              {t('todayUi.sectionProgress', {
                done: formatNumber(tally.done),
                total: formatNumber(tally.total),
              })}
            </AppText>
            <AvatarStack people={faces} size={22} max={3} />
          </View>
        ) : undefined
      }
    />
  );
}

type ControlProps = {
  habit: Habit;
  count: number;
  finished: boolean;
  onBump: (habit: Habit, delta: number) => void;
};

function CheckControl({ habit, count, finished, onBump }: ControlProps) {
  const { t } = useTranslation();
  const { scale, pressIn, pressOut } = usePop();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: finished }}
        accessibilityLabel={t(finished ? 'todayUi.checkDone' : 'todayUi.checkTodo', {
          title: habit.title,
        })}
        hitSlop={hitSlopFor(Sizes.habitCheck)}
        onPress={() => onBump(habit, toggleDelta(count))}
        onPressIn={pressIn}
        onPressOut={pressOut}
      >
        <CheckCircle done={finished} size={Sizes.habitCheck} />
      </Pressable>
    </Animated.View>
  );
}

function CounterControl({
  habit,
  count,
  finished,
  onBump,
  onOpenMisbaha,
}: ControlProps & { onOpenMisbaha?: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { scale, pressIn, pressOut } = usePop(1.1, 0.92);
  const atMax = count >= habit.target;
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('spaceR12.counterTap', {
          title: habit.title,
          count: formatNumber(count),
          target: formatNumber(habit.target),
        })}
        hitSlop={hitSlopFor(Sizes.habitCheck)}
        onPress={() => (atMax ? undefined : onBump(habit, 1))}
        onLongPress={onOpenMisbaha}
        onPressIn={pressIn}
        onPressOut={pressOut}
      >
        <ProgressRing
          progress={habit.target > 0 ? count / habit.target : 0}
          size={Sizes.habitCheck}
          strokeWidth={4}
          color={finished ? theme.success : theme.primary}
        >
          <AppText
            variant="label"
            color={finished ? 'success' : 'text'}
            style={styles.ringText}
            numberOfLines={1}
          >
            {formatNumber(count)}
          </AppText>
        </ProgressRing>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  partner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one + 2 },
  ringText: { fontSize: 12, lineHeight: 16 },
});
