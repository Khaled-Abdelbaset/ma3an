import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Chip,
  Dialog,
  ScreenHeader,
  SegmentedControl,
  Stepper,
  TextField,
} from '@/components/ui';
import { FontFamily, Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { START_ALIGN } from '@/lib/rtl';
import { ReminderField } from '@/features/reminders/components/reminder-field';
import { requestReminderSync } from '@/features/reminders/sync';
import { parseRemindAt, sameTime, toRemindAt, type ReminderTime } from '@/features/reminders/time';
import { AddSectionSheet } from '@/features/sections/components/add-section-sheet';
import { sectionLabel } from '@/features/sections/logic';
import { toLocalDateString } from '@/lib/date';
import type { MessageKey } from '@/i18n';

import type { Section } from '@/features/sections/api';

import {
  addHabit,
  deleteHabit,
  getTodayCounts,
  listSections,
  updateHabit,
  type Habit,
} from '../api';
import { HABIT_PRESETS, presetTitle } from '../presets';
import {
  EVERY_DAY,
  isEveryDay,
  normalizeMask,
  scheduleToStore,
  toggleDay,
  WEEKDAYS,
} from '../schedule';
import { canStep, QUICK_TARGETS, stepFromText } from '../target';
import { targetLoweringImpact, type TargetImpact } from '../target-impact';
import { TargetLoweringDialog } from './target-lowering-dialog';
import {
  COUNTER_MAX,
  COUNTER_MIN,
  hasErrors,
  normalizeDigits,
  parseTarget,
  validateHabit,
  type HabitErrors,
  type HabitKind,
} from '../validation';

type Props = {
  spaceId: string;
  /** Pass an existing habit to edit it (F10); leave out to add one (F9). */
  habit?: Habit;
  /** Section for a new habit; defaults to the space's first section. */
  sectionId?: string;
  onDone: () => void;
  /** Back arrow in the header. */
  onBack?: () => void;
};

export function HabitForm({ spaceId, habit, sectionId, onDone, onBack }: Props) {
  const theme = useTheme();
  const { t, formatNumber } = useTranslation();
  const editing = !!habit;

  /** Shown while typing: digits as Arabic-Indic (٣٣), accepted back as either kind. */
  function displayTarget(text: string): string {
    const clean = normalizeDigits(text);
    return /^\d+$/.test(clean) ? formatNumber(Number(clean)) : text;
  }

  const [title, setTitle] = useState(habit?.title ?? '');
  const [kind, setKind] = useState<HabitKind>((habit?.kind as HabitKind) ?? 'check');
  const [targetText, setTargetText] = useState(
    habit && habit.kind === 'counter' ? displayTarget(String(habit.target)) : '',
  );
  const [reminder, setReminder] = useState<ReminderTime | null>(parseRemindAt(habit?.remind_at));
  const [days, setDays] = useState(normalizeMask(habit?.days));
  const [errors, setErrors] = useState<HabitErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [addingSection, setAddingSection] = useState(false);
  const [sections, setSections] = useState<Section[]>([]);
  const [pickedSection, setPickedSection] = useState<string | undefined>(
    habit?.section_id ?? sectionId,
  );

  useEffect(() => {
    let active = true;
    listSections(spaceId).then((result) => {
      if (active && result.error === null) setSections(result.data);
    });
    return () => {
      active = false;
    };
  }, [spaceId]);

  const [lowering, setLowering] = useState<TargetImpact | null>(null);

  async function save(confirmed = false) {
    const schedule = scheduleToStore(days, habit ?? null, toLocalDateString());
    const draft = { title, kind, targetText, remindAt: toRemindAt(reminder), schedule };
    const found = validateHabit(draft);
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;

    setBusy(true);
    // F10: a lower goal caps today's counts for good, so ask first (counter habits only).
    const newTarget = parseTarget(targetText);
    if (!confirmed && habit && habit.kind === 'counter' && kind === 'counter' && newTarget) {
      const counts = await getTodayCounts(habit.id, toLocalDateString());
      if (counts.data === null) {
        setBusy(false);
        setFormError(counts.error);
        return;
      }
      const impact = targetLoweringImpact(habit.target, newTarget, counts.data);
      if (impact.warn) {
        setBusy(false);
        setLowering(impact);
        return;
      }
    }
    const result = habit
      ? await updateHabit(
          habit.id,
          draft,
          pickedSection !== habit.section_id ? pickedSection : undefined,
        )
      : await addHabit(spaceId, draft, pickedSection);
    setBusy(false);
    setLowering(null);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    // Re-plan this phone's reminders; a newly chosen time may need the permission explained again.
    requestReminderSync({
      askAgain: !!reminder && !sameTime(reminder, parseRemindAt(habit?.remind_at)),
    });
    onDone();
  }

  async function runDelete() {
    if (!habit) return;
    setBusy(true);
    const { error } = await deleteHabit(habit.id);
    setBusy(false);
    setConfirmingDelete(false);
    if (error) setFormError(error);
    else {
      requestReminderSync();
      onDone();
    }
  }

  const currentTarget = parseTarget(targetText);
  const activeSection = pickedSection ?? sections[0]?.id;

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <ScreenHeader
            title={editing ? t('habit.editTitle') : t('habit.newTitle')}
            onBack={onBack}
          />
        </View>
        {formError ? (
          <View style={styles.banner}>
            <Banner tone="error" message={formError} />
          </View>
        ) : null}

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <TextField
            label={t('habit.name')}
            value={title}
            onChangeText={setTitle}
            placeholder={t('habit.namePlaceholder')}
            maxLength={100}
            error={errors.title}
          />

          {!editing ? (
            <View style={styles.group}>
              <AppText variant="label" color="textSecondary">
                {t('formR13.quickPick')}
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipRow}
              >
                {HABIT_PRESETS.map((preset) => (
                  <Chip
                    key={preset.id}
                    label={`${presetTitle(preset.id)} · ${formatNumber(preset.target)}`}
                    selected={
                      kind === 'counter' &&
                      title === presetTitle(preset.id) &&
                      currentTarget === preset.target
                    }
                    onPress={() => {
                      setTitle(presetTitle(preset.id));
                      setKind('counter');
                      setTargetText(formatNumber(preset.target));
                      setErrors({});
                    }}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.row}>
            <AppText variant="label" color="textSecondary" style={styles.label}>
              {t('habit.kind')}
            </AppText>
            <View style={styles.flex}>
              <SegmentedControl
                accessibilityLabel={t('habit.kind')}
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'check', label: t('forms.habit.kind.check'), icon: 'check' },
                  { value: 'counter', label: t('forms.habit.kind.counter'), icon: 'counter' },
                ]}
              />
            </View>
          </View>

          {kind === 'counter' ? (
            <View style={styles.group}>
              <View style={styles.row}>
                <AppText variant="label" color="textSecondary" style={styles.label}>
                  {t('formR13.goal')}
                </AppText>
                <View style={styles.flex}>
                  <Stepper
                    incrementLabel={t('forms.stepper.increase')}
                    decrementLabel={t('forms.stepper.decrease')}
                    canIncrement={canStep(targetText, 1)}
                    canDecrement={canStep(targetText, -1)}
                    onIncrement={() => setTargetText(formatNumber(stepFromText(targetText, 1)))}
                    onDecrement={() => setTargetText(formatNumber(stepFromText(targetText, -1)))}
                  >
                    <TextInput
                      accessibilityLabel={t('habit.targetLabel')}
                      value={targetText}
                      onChangeText={(text) => setTargetText(displayTarget(text))}
                      keyboardType="number-pad"
                      placeholder={formatNumber(33)}
                      placeholderTextColor={theme.textSecondary}
                      selectionColor={theme.primary}
                      maxLength={9}
                      style={[
                        styles.number,
                        {
                          color: theme.text,
                          backgroundColor: theme.backgroundElement,
                          borderColor: errors.target ? theme.error : 'transparent',
                        },
                      ]}
                    />
                  </Stepper>
                </View>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipRow}
              >
                {QUICK_TARGETS.map((value) => (
                  <Chip
                    key={value}
                    label={formatNumber(value)}
                    selected={currentTarget === value}
                    onPress={() => setTargetText(formatNumber(value))}
                  />
                ))}
              </ScrollView>
              <AppText
                variant="caption"
                color={errors.target ? 'error' : 'textSecondary'}
                accessibilityLiveRegion={errors.target ? 'polite' : 'none'}
              >
                {errors.target ??
                  (editing
                    ? t('habit.targetLowered')
                    : t('forms.habit.goalRange', { min: COUNTER_MIN, max: COUNTER_MAX }))}
              </AppText>
            </View>
          ) : null}

          <View style={styles.row}>
            <AppText variant="label" color="textSecondary" style={styles.label}>
              {t('habit.section')}
            </AppText>
            <View style={[styles.flex, styles.chipWrap]}>
              {sections.map((s) => (
                <Chip
                  key={s.id}
                  label={sectionLabel(s.title)}
                  selected={activeSection === s.id}
                  onPress={() => setPickedSection(s.id)}
                />
              ))}
              <Chip
                icon="plus"
                label={t('formR13.sectionAdd')}
                onPress={() => setAddingSection(true)}
              />
            </View>
          </View>

          <View style={styles.group}>
            <AppText variant="label" color="textSecondary">
              {t('scheduleP4.repeat')}
            </AppText>
            <View style={styles.chipWrap}>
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
            {editing && normalizeMask(habit?.days) !== days ? (
              <AppText variant="caption" color="textSecondary">
                {t('scheduleP4.startsTomorrow')}
              </AppText>
            ) : null}
          </View>

          <ReminderField value={reminder} onChange={setReminder} />

          {editing ? (
            <View style={styles.delete}>
              <Button
                title={t('habit.delete')}
                icon="trash-can-outline"
                variant="danger"
                disabled={busy}
                onPress={() => setConfirmingDelete(true)}
              />
            </View>
          ) : null}
        </ScrollView>

        <View
          style={[styles.bar, { backgroundColor: theme.surface, borderTopColor: theme.border }]}
        >
          <Button
            title={editing ? t('common.save') : t('formR13.addButton')}
            icon="check"
            size="lg"
            fullWidth
            loading={busy && !confirmingDelete}
            disabled={busy}
            onPress={() => save()}
          />
        </View>
      </KeyboardAvoidingView>

      <AddSectionSheet
        visible={addingSection}
        spaceId={spaceId}
        onDismiss={() => setAddingSection(false)}
        onAdded={(section) => {
          setSections((current) => [...current, section]);
          setPickedSection(section.id);
        }}
      />

      <TargetLoweringDialog
        impact={lowering}
        busy={busy}
        onKeep={() => setLowering(null)}
        onLower={() => save(true)}
      />

      <Dialog
        visible={confirmingDelete}
        title={t('habit.delete')}
        message={t('habit.deleteConfirm')}
        onDismiss={() => setConfirmingDelete(false)}
        actions={[
          { label: t('common.delete'), variant: 'danger', loading: busy, onPress: runDelete },
          {
            label: t('common.cancel'),
            variant: 'ghost',
            onPress: () => setConfirmingDelete(false),
          },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three },
  banner: { paddingHorizontal: Spacing.three },
  content: { padding: Spacing.three, gap: Spacing.three },
  group: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { width: 72 },
  chipRow: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.one },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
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
  delete: { alignItems: 'center' },
  bar: {
    padding: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
