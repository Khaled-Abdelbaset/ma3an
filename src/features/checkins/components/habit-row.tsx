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
      height={ROW_HEIGHT}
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
          <PartnerState
            name={displayName(partner.userId, names)}
            uri={names.avatars?.[partner.userId]}
            finished={partner.finished}
            completedAt={partner.completedAt}
          />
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
        hitSlop={hitSlopFor(CHECK_SIZE)}
        onPress={() => onBump(habit, toggleDelta(count))}
        onPressIn={pressIn}
        onPressOut={pressOut}
      >
        <CheckCircle done={finished} size={CHECK_SIZE} />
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
        hitSlop={hitSlopFor(CHECK_SIZE)}
        onPress={() => (atMax ? undefined : onBump(habit, 1))}
        onLongPress={onOpenMisbaha}
        onPressIn={pressIn}
        onPressOut={pressOut}
      >
        <ProgressRing
          progress={habit.target > 0 ? count / habit.target : 0}
          size={CHECK_SIZE}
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

/** Compact row (#40): 52dp instead of 60, with a 36dp check. */
const ROW_HEIGHT = 52;
const CHECK_SIZE = 36;

/**
 * What the other person did, as a face (#34, the F14 purpose): finished = their avatar with its
 * check ring and the time they finished; not yet = the same face dimmed with a small "Not yet".
 */
function PartnerState({
  name,
  uri,
  finished,
  completedAt,
}: {
  name: string;
  uri?: string | null;
  finished: boolean;
  completedAt: string | null;
}) {
  const { t } = useTranslation();
  const label = finished && completedAt ? formatFinishTime(completedAt) : t('spaceSheet.notYet');
  return (
    <View style={styles.partner}>
      <AppText variant="caption" color={finished ? 'success' : 'textSecondary'} numberOfLines={1}>
        {label}
      </AppText>
      <View style={finished ? undefined : styles.dim}>
        <Avatar name={name} uri={uri} size={Sizes.partnerAvatar} done={finished} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.45 },
  partner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one + 2 },
  ringText: { fontSize: 12, lineHeight: 16 },
});
