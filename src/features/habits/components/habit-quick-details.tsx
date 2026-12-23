import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText, Button, Chip, Icon, Stepper, type IconName } from '@/components/ui';
import { FontFamily, Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { TimePickerSheet } from '@/features/reminders/components/time-picker-sheet';
import { formatReminderTime, parseRemindAt, toRemindAt } from '@/features/reminders/time';
import { AddSectionSheet } from '@/features/sections/components/add-section-sheet';
import { sectionLabel } from '@/features/sections/logic';
import { useSections } from '@/features/sections/use-sections';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation, type MessageKey } from '@/i18n';
import { START_ALIGN } from '@/lib/rtl';

import type { Habit } from '../api';
import {
  daysFromMask,
  EVERY_DAY,
  isEveryDay,
  normalizeMask,
  toggleDay,
  WEEKDAYS,
} from '../schedule';
import { canStep, QUICK_TARGETS, stepFromText } from '../target';
import type { TargetImpact } from '../target-impact';
import { useHabitQuickEdit } from '../use-quick-edit';
import { COUNTER_MAX, COUNTER_MIN, normalizeDigits, parseTarget } from '../validation';
import { TargetLoweringDialog } from './target-lowering-dialog';

type Open = 'section' | 'days' | 'goal' | null;

/**
 * The habit sheet's details as rows you can change right there (#43): section, reminder, repeat
 * and, for a counter, the daily goal. A tap opens a small picker under the row (the reminder
 * opens the time sheet); each change is saved at once as a mutation, so the sheet, the row and
 * Home update together. Title, type and deletion stay in the edit form.
 */
export function HabitQuickDetails({
  habit,
  sectionTitle,
}: {
  habit: Habit;
  /** The habit's section, already worded for the screen (default-section label). */
  sectionTitle: string;
}) {
  const { t, formatNumber } = useTranslation();
  const theme = useTheme();
  const { clock } = useTimeFormat();
  const { save, goalImpact, saving, error } = useHabitQuickEdit(habit.space_id);
  const sectionsQuery = useSections(habit.space_id);
  const sections = sectionsQuery.sections ?? [];

  const [open, setOpen] = useState<Open>(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const [addingSection, setAddingSection] = useState(false);
  const [days, setDays] = useState(() => normalizeMask(habit.days));
  const [goalText, setGoalText] = useState(() => formatNumber(habit.target));
  const [lowering, setLowering] = useState<TargetImpact | null>(null);
  const [checking, setChecking] = useState(false);

  const isCounter = habit.kind === 'counter';
  const reminder = parseRemindAt(habit.remind_at);
  const goal = parseTarget(goalText);
  const goalValid = goal !== null && goal >= COUNTER_MIN && goal <= COUNTER_MAX;
  const daysChanged = days !== normalizeMask(habit.days);

  /** One picker at a time; opening one starts it from the habit's saved value. */
  function toggle(next: Exclude<Open, null>) {
    if (open === next) {
      setOpen(null);
      return;
    }
    setDays(normalizeMask(habit.days));
    setGoalText(formatNumber(habit.target));
    setOpen(next);
  }

  function showGoal(text: string) {
    const clean = normalizeDigits(text);
    setGoalText(/^\d+$/.test(clean) ? formatNumber(Number(clean)) : text);
  }

  async function saveGoal(confirmed = false) {
    if (!goalValid || goal === null) return;
    if (!confirmed) {
      setChecking(true);
      const impact = await goalImpact(habit, goal);
      setChecking(false);
      if (!impact) return;
      if (impact.warn) {
        setLowering(impact);
        return;
      }
    }
    setLowering(null);
    if (await save(habit, { field: 'goal', target: goal })) setOpen(null);
  }

  const repeatText = isEveryDay(habit.days)
    ? t('scheduleP4.everyDay')
    : daysFromMask(normalizeMask(habit.days))
        .map((d) => t(`todayUi.day.long.${d}` as MessageKey))
        .join(' · ');

  return (
    <View style={styles.details} accessibilityLabel={t('spaceSheet.detailsTitle')}>
      <Row
        label={t('spaceSheet.section')}
        value={sectionTitle}
        icon={open === 'section' ? 'chevron-up' : 'chevron-down'}
        expanded={open === 'section'}
        onPress={() => toggle('section')}
      >
        {open === 'section' ? (
          <View style={[styles.picker, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.chips}>
              {sections.map((s) => (
                <Chip
                  key={s.id}
                  label={sectionLabel(s)}
                  selected={habit.section_id === s.id}
                  onPress={async () => {
                    if (await save(habit, { field: 'section', sectionId: s.id })) setOpen(null);
                  }}
                />
              ))}
              <Chip
                icon="plus"
                label={t('formR13.sectionAdd')}
                onPress={() => setAddingSection(true)}
              />
            </View>
          </View>
        ) : null}
      </Row>

      <Row
        label={t('spaceSheet.reminder')}
        value={
          reminder
            ? t('spaceSheet.reminderAt', { time: formatReminderTime(reminder, clock) })
            : t('formR13.timeNone')
        }
        icon={reminder ? 'clock-outline' : 'bell-off-outline'}
        onPress={() => {
          setOpen(null);
          setTimeOpen(true);
        }}
      />

      <Row
        label={t('spaceSheet.repeat')}
        value={repeatText}
        icon={open === 'days' ? 'chevron-up' : 'chevron-down'}
        expanded={open === 'days'}
        onPress={() => toggle('days')}
      >
        {open === 'days' ? (
          <View style={[styles.picker, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.chips}>
              <Chip
                label={t('scheduleP4.everyDay')}
                selected={isEveryDay(days)}
                onPress={() => setDays(EVERY_DAY)}
              />
              {WEEKDAYS.map((weekday) => (
                <Chip
                  key={weekday}
                  label={t(`todayUi.day.long.${weekday}` as MessageKey)}
                  selected={!isEveryDay(days) && (days & (1 << weekday)) !== 0}
                  onPress={() =>
                    setDays(
                      (current) => toggleDay(isEveryDay(current) ? 0 : current, weekday) || current,
                    )
                  }
                />
              ))}
            </View>
            {daysChanged ? (
              <AppText variant="caption" color="textSecondary">
                {t('scheduleP4.startsTomorrow')}
              </AppText>
            ) : null}
            <Button
              title={t('common.save')}
              icon="check"
              size="md"
              disabled={!daysChanged || saving}
              loading={saving}
              onPress={async () => {
                if (await save(habit, { field: 'days', days })) setOpen(null);
              }}
            />
          </View>
        ) : null}
      </Row>

      {isCounter ? (
        <Row
          label={t('spaceSheet.goal')}
          value={formatNumber(habit.target)}
          icon={open === 'goal' ? 'chevron-up' : 'chevron-down'}
          expanded={open === 'goal'}
          onPress={() => toggle('goal')}
        >
          {open === 'goal' ? (
            <View style={[styles.picker, { backgroundColor: theme.backgroundElement }]}>
              <Stepper
                incrementLabel={t('forms.stepper.increase')}
                decrementLabel={t('forms.stepper.decrease')}
                canIncrement={canStep(goalText, 1)}
                canDecrement={canStep(goalText, -1)}
                onIncrement={() => setGoalText(formatNumber(stepFromText(goalText, 1)))}
                onDecrement={() => setGoalText(formatNumber(stepFromText(goalText, -1)))}
              >
                <TextInput
                  accessibilityLabel={t('habit.targetLabel')}
                  value={goalText}
                  onChangeText={showGoal}
                  keyboardType="number-pad"
                  placeholderTextColor={theme.textSecondary}
                  selectionColor={theme.primary}
                  maxLength={9}
                  style={[
                    styles.number,
                    {
                      color: theme.text,
                      backgroundColor: theme.surface,
                      borderColor: goalValid ? 'transparent' : theme.error,
                    },
                  ]}
                />
              </Stepper>
              <View style={styles.chips}>
                {QUICK_TARGETS.map((value) => (
                  <Chip
                    key={value}
                    label={formatNumber(value)}
                    selected={goal === value}
                    onPress={() => setGoalText(formatNumber(value))}
                  />
                ))}
              </View>
              {!goalValid ? (
                <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
                  {t('habit.val.target', { min: COUNTER_MIN, max: COUNTER_MAX })}
                </AppText>
              ) : null}
              <Button
                title={t('common.save')}
                icon="check"
                size="md"
                disabled={!goalValid || goal === habit.target || saving || checking}
                loading={saving || checking}
                onPress={() => saveGoal()}
              />
            </View>
          ) : null}
        </Row>
      ) : null}

      {error ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}

      <TimePickerSheet
        visible={timeOpen}
        value={reminder}
        onChange={(time) => void save(habit, { field: 'reminder', remindAt: toRemindAt(time) })}
        onDismiss={() => setTimeOpen(false)}
      />

      <AddSectionSheet
        visible={addingSection}
        spaceId={habit.space_id}
        onDismiss={() => setAddingSection(false)}
        onAdded={async (section) => {
          sectionsQuery.reload();
          if (await save(habit, { field: 'section', sectionId: section.id })) setOpen(null);
        }}
      />

      <TargetLoweringDialog
        impact={lowering}
        busy={saving}
        onKeep={() => setLowering(null)}
        onLower={() => saveGoal(true)}
      />
    </View>
  );
}

/** A detail row that says it can be changed: label, value and a hint icon; the picker below. */
function Row({
  label,
  value,
  icon,
  expanded,
  onPress,
  children,
}: {
  label: string;
  value: string;
  icon: IconName;
  /** Set for a row whose picker opens under it. */
  expanded?: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.rowWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityHint={t('habitQuick.changeHint')}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
        <View style={styles.value}>
          <AppText variant="body" style={styles.valueText} numberOfLines={2}>
            {value}
          </AppText>
          <Icon name={icon} size={18} color="textSecondary" />
        </View>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  details: { gap: Spacing.one },
  rowWrap: { gap: Spacing.one },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: 44,
  },
  pressed: { opacity: 0.6 },
  value: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexShrink: 1 },
  valueText: { flexShrink: 1, textAlign: START_ALIGN === 'right' ? 'left' : 'right' },
  picker: { gap: Spacing.two, padding: Spacing.two, borderRadius: Radius.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  number: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: FontFamily.bold,
    fontSize: Typography.title.fontSize,
    height: Sizes.field,
    paddingVertical: 0,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: 2,
    writingDirection: START_ALIGN === 'right' ? 'rtl' : 'ltr',
  },
});
