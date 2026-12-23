import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, BottomSheet, Button, Icon, IconButton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { daysFromMask, isEveryDay } from '@/features/habits/schedule';
import { formatReminderTime, parseRemindAt } from '@/features/reminders/time';
import { useKeepPrevious } from '@/hooks/use-keep-previous';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { NUMBER_LINE_ROW } from '@/lib/rtl';

import { toggleDelta } from '../logic';
import {
  displayName,
  formatFinishTime,
  memberStatuses,
  statusText,
  type PersonNames,
} from '../people';
import { sortByFinish } from '../space-view';
import type { CheckinRow, HabitRow, MemberRow } from '../types';

/**
 * Everything the row hides: every person's progress (newest finish first, never a ranking),
 * done together, my own controls, the counter screen and edit. It is also how a habit that is
 * not scheduled today stays reachable and editable.
 */
export function HabitSheet({
  habit,
  sectionTitle,
  due,
  members,
  checkins,
  userId,
  names,
  together,
  waiting,
  onBump,
  onEdit,
  onOpenMisbaha,
  onDismiss,
}: {
  /** null closes the sheet. */
  habit: HabitRow | null;
  /** Title of the habit's section, already worded for the screen (default-section label). */
  sectionTitle: string;
  /** The habit is scheduled today. A resting one shows no controls, only its details. */
  due: boolean;
  members: MemberRow[];
  checkins: CheckinRow[];
  userId: string | undefined;
  names: PersonNames;
  together: boolean;
  waiting: boolean;
  onBump: (habit: HabitRow, delta: number) => void;
  onEdit: (habit: HabitRow) => void;
  onOpenMisbaha: (habit: HabitRow) => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  // Keeps the content while the sheet slides out.
  const shown = useKeepPrevious(habit);
  const statuses = shown ? sortByFinish(memberStatuses(shown.id, members, checkins, userId)) : [];
  const mine = statuses.find((s) => s.userId === userId);
  const isCounter = shown?.kind === 'counter';
  const reminder = parseRemindAt(shown?.remind_at);

  return (
    <BottomSheet visible={habit !== null} onDismiss={onDismiss} accessibilityLabel={shown?.title}>
      {shown ? (
        <>
          <View style={styles.head}>
            <View style={styles.grow}>
              <AppText variant="heading" accessibilityRole="header">
                {shown.title}
              </AppText>
              {!due ? (
                <AppText variant="caption" color="textSecondary">
                  {t('spaceR12.notDueToday')}
                </AppText>
              ) : null}
            </View>
            <IconButton
              icon="pencil-outline"
              accessibilityLabel={t('spaceR12.sheetEdit')}
              onPress={() => onEdit(shown)}
            />
          </View>

          {together || waiting ? (
            <View style={styles.line}>
              <Icon
                name={together ? 'check-all' : 'check'}
                size={18}
                color={together ? 'success' : 'textSecondary'}
              />
              <AppText variant="label" color={together ? 'success' : 'textSecondary'}>
                {together
                  ? members.length > 1
                    ? t('habitCard.togetherMany')
                    : t('habitCard.togetherSolo')
                  : t('habitCard.doneWaiting')}
              </AppText>
            </View>
          ) : null}

          {due && isCounter ? (
            <View style={[styles.counter, NUMBER_LINE_ROW]}>
              <IconButton
                icon="minus"
                accessibilityLabel={t('habitCard.decrease')}
                disabled={(mine?.count ?? 0) <= 0}
                onPress={() => onBump(shown, -1)}
              />
              <AppText variant="title">
                {`${formatNumber(mine?.count ?? 0)} / ${formatNumber(shown.target)}`}
              </AppText>
              <IconButton
                icon="plus"
                tone="primary"
                accessibilityLabel={t('habitCard.increase')}
                disabled={(mine?.count ?? 0) >= shown.target}
                onPress={() => onBump(shown, 1)}
              />
            </View>
          ) : null}
          {due && !isCounter ? (
            mine?.finished ? (
              <View style={[styles.doneBox, { backgroundColor: theme.successSoft }]}>
                <View style={styles.doneState}>
                  <Icon name="check-circle" size={26} color="success" />
                  <AppText variant="bodyStrong" color="success" style={styles.grow}>
                    {mine.completedAt
                      ? t('spaceSheet.doneAt', { time: formatFinishTime(mine.completedAt) })
                      : t('spaceSheet.done')}
                  </AppText>
                </View>
                <Button
                  title={t('spaceSheet.undo')}
                  variant="ghost"
                  size="md"
                  onPress={() => onBump(shown, toggleDelta(mine.count))}
                />
              </View>
            ) : (
              <Button
                title={t('spaceSheet.markDone')}
                variant="primary"
                icon="check"
                onPress={() => onBump(shown, toggleDelta(mine?.count ?? 0))}
              />
            )
          ) : null}
          {due && isCounter && mine?.finished ? (
            <View style={[styles.doneBox, { backgroundColor: theme.successSoft }]}>
              <View style={styles.doneState}>
                <Icon name="check-circle" size={26} color="success" />
                <AppText variant="bodyStrong" color="success">
                  {mine.completedAt
                    ? t('spaceSheet.doneAt', { time: formatFinishTime(mine.completedAt) })
                    : t('spaceSheet.done')}
                </AppText>
              </View>
            </View>
          ) : null}

          <View style={styles.details} accessibilityLabel={t('spaceSheet.detailsTitle')}>
            <Fact label={t('spaceSheet.section')} value={sectionTitle} />
            <Fact
              label={t('spaceSheet.repeat')}
              value={
                isEveryDay(shown.days)
                  ? t('scheduleP4.everyDay')
                  : daysFromMask(shown.days)
                      .map((d) => t(`todayUi.day.long.${d}` as MessageKey))
                      .join(' · ')
              }
            />
            <Fact
              label={t('spaceSheet.reminder')}
              value={
                reminder
                  ? t('spaceSheet.reminderAt', { time: formatReminderTime(reminder) })
                  : t('formR13.timeNone')
              }
            />
            <Fact
              label={t('spaceSheet.type')}
              value={t(isCounter ? 'forms.habit.kind.counter' : 'forms.habit.kind.check')}
            />
            {isCounter ? (
              <Fact label={t('spaceSheet.goal')} value={formatNumber(shown.target)} />
            ) : null}
          </View>

          {statuses.length > 0 ? (
            <View style={styles.people}>
              <AppText variant="label" color="textSecondary">
                {t('spaceR12.sheetPeople')}
              </AppText>
              {statuses.map((status) => {
                const name =
                  status.userId === userId ? t('common.you') : displayName(status.userId, names);
                const text = statusText(status, shown);
                return (
                  <View
                    key={status.userId}
                    accessible
                    accessibilityLabel={`${name}, ${text}`}
                    style={styles.person}
                  >
                    <Avatar
                      name={name}
                      uri={names.avatars?.[status.userId]}
                      size={36}
                      done={status.finished}
                    />
                    <View style={styles.grow}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {name}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={status.finished ? 'success' : 'textSecondary'}
                        numberOfLines={1}
                      >
                        {text}
                      </AppText>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          {isCounter ? (
            <Button
              title={t('habitCard.openMisbaha')}
              variant="secondary"
              icon="counter"
              onPress={() => onOpenMisbaha(shown)}
            />
          ) : null}
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <Button
            title={t('spaceR12.sheetEdit')}
            variant="outline"
            icon="pencil-outline"
            onPress={() => onEdit(shown)}
          />
        </>
      ) : null}
    </BottomSheet>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.fact}>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="body" style={styles.factValue}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  doneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    borderRadius: Radius.lg,
    paddingStart: Spacing.three,
    paddingEnd: Spacing.one,
    paddingVertical: Spacing.one,
    minHeight: 52,
  },
  doneState: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexShrink: 1 },
  details: { gap: Spacing.two },
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  factValue: { flexShrink: 1, textAlign: 'right' },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  people: { gap: Spacing.two },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  rule: { height: StyleSheet.hairlineWidth },
});
