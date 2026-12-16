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
  FormSection,
  ScreenHeader,
  SegmentedControl,
  Stepper,
  TextField,
} from '@/components/ui';
import { FontFamily, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { START_ALIGN } from '@/lib/rtl';
import { ReminderField } from '@/features/reminders/components/reminder-field';
import { requestReminderSync } from '@/features/reminders/sync';
import { parseRemindAt, sameTime, toRemindAt, type ReminderTime } from '@/features/reminders/time';
import { sectionLabel } from '@/features/sections/logic';

import { addHabit, deleteHabit, listSections, updateHabit, type Habit } from '../api';
import { HABIT_PRESETS, presetTitle } from '../presets';
import { canStep, QUICK_TARGETS, stepFromText } from '../target';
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
  const [errors, setErrors] = useState<HabitErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [sections, setSections] = useState<{ id: string; title: string }[]>([]);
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

  async function save() {
    const draft = { title, kind, targetText, remindAt: toRemindAt(reminder) };
    const found = validateHabit(draft);
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;

    setBusy(true);
    const result = habit
      ? await updateHabit(
          habit.id,
          draft,
          pickedSection !== habit.section_id ? pickedSection : undefined,
        )
      : await addHabit(spaceId, draft, pickedSection);
    setBusy(false);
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

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title={editing ? t('habit.editTitle') : t('habit.newTitle')}
            onBack={onBack}
          />

          {!editing ? (
            <View style={styles.group}>
              <AppText variant="label" color="textSecondary">
                {t('habit.pickPreset')}
              </AppText>
              <View style={styles.chips}>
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
              </View>
            </View>
          ) : null}

          <FormSection>
            <TextField
              label={t('habit.name')}
              value={title}
              onChangeText={setTitle}
              placeholder={t('habit.namePlaceholder')}
              maxLength={100}
              error={errors.title}
            />

            <View style={styles.group}>
              <AppText variant="label" color="textSecondary">
                {t('habit.kind')}
              </AppText>
              <SegmentedControl
                accessibilityLabel={t('habit.kind')}
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'check', label: t('forms.habit.kind.check'), icon: 'check' },
                  { value: 'counter', label: t('forms.habit.kind.counter'), icon: 'counter' },
                ]}
              />
              <AppText variant="caption" color="textSecondary">
                {kind === 'check'
                  ? t('forms.habit.kindHint.check')
                  : t('forms.habit.kindHint.counter')}
              </AppText>
            </View>
          </FormSection>

          {kind === 'counter' ? (
            <FormSection title={t('habit.targetLabel')}>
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
                    styles.bigNumber,
                    {
                      color: theme.text,
                      backgroundColor: theme.backgroundElement,
                      borderColor: errors.target ? theme.error : 'transparent',
                    },
                  ]}
                />
              </Stepper>
              <AppText
                variant="caption"
                color={errors.target ? 'error' : 'textSecondary'}
                accessibilityLiveRegion={errors.target ? 'polite' : 'none'}
                style={styles.center}
              >
                {errors.target ??
                  t('forms.habit.goalRange', {
                    min: COUNTER_MIN,
                    max: COUNTER_MAX,
                  })}
              </AppText>
              <View style={styles.group}>
                <AppText variant="label" color="textSecondary">
                  {t('forms.habit.quickGoals')}
                </AppText>
                <View style={styles.quick}>
                  {QUICK_TARGETS.map((value) => (
                    <Button
                      key={value}
                      title={formatNumber(value)}
                      variant={currentTarget === value ? 'primary' : 'secondary'}
                      onPress={() => setTargetText(formatNumber(value))}
                      style={styles.quickButton}
                    />
                  ))}
                </View>
              </View>
              {editing ? (
                <AppText variant="caption" color="textSecondary">
                  {t('habit.targetLowered')}
                </AppText>
              ) : null}
            </FormSection>
          ) : null}

          <ReminderField value={reminder} onChange={setReminder} />

          {sections.length > 1 ? (
            <FormSection title={t('habit.section')}>
              <View style={styles.chips}>
                {sections.map((s) => (
                  <Chip
                    key={s.id}
                    label={sectionLabel(s.title)}
                    selected={(pickedSection ?? sections[0].id) === s.id}
                    onPress={() => setPickedSection(s.id)}
                  />
                ))}
              </View>
            </FormSection>
          ) : null}

          {formError ? <Banner tone="error" message={formError} /> : null}

          <Button
            title={editing ? t('common.save') : t('common.add')}
            icon="check"
            size="lg"
            fullWidth
            loading={busy && !confirmingDelete}
            disabled={busy}
            onPress={save}
          />

          {editing ? (
            <FormSection
              tone="danger"
              title={t('forms.dangerZone')}
              description={t('forms.habit.deleteHint')}
            >
              <Button
                title={t('habit.delete')}
                icon="trash-can-outline"
                variant="danger"
                fullWidth
                disabled={busy}
                onPress={() => setConfirmingDelete(true)}
              />
            </FormSection>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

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
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  group: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  center: { textAlign: 'center' },
  bigNumber: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: FontFamily.bold,
    fontSize: Typography.display.fontSize,
    lineHeight: Typography.display.lineHeight,
    minHeight: 64,
    paddingVertical: 0,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: 2,
    // Keeps the caret on the start edge consistent with the rest of the form.
    writingDirection: START_ALIGN === 'right' ? 'rtl' : 'ltr',
  },
  quick: { flexDirection: 'row', gap: Spacing.two },
  quickButton: { flex: 1, alignSelf: 'stretch' },
});
