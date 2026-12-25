import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText, BottomSheet, Button, Chip, SegmentedControl, Stepper } from '@/components/ui';
import { FontFamily, Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n/use-translation';
import { NUMBER_LINE_ROW } from '@/lib/rtl';

import { saveTimeFormat } from '../time-format-store';
import {
  DEFAULT_REMINDER,
  formatReminderTime,
  from12Hour,
  parseTimePart,
  REMINDER_PRESETS,
  sameTime,
  stepHour,
  stepMinute,
  to12Hour,
  togglePeriod,
  withMinute,
  type ReminderTime,
} from '../time';

type Props = {
  visible: boolean;
  /** The current reminder; null opens the sheet on the default time. */
  value: ReminderTime | null;
  /** Called with the chosen time, or null for "no reminder". */
  onChange: (value: ReminderTime | null) => void;
  onDismiss: () => void;
  /** Heading of the sheet; the reminder title by default. */
  title?: string;
  /** Show the "no reminder" button. Off when a time is required (quiet hours). */
  allowNone?: boolean;
};

type PartProps = {
  /** What is shown when not typing, e.g. 9 or 05. */
  shown: string;
  accessibilityLabel: string;
  /** Receives the typed text; invalid text is ignored and the field snaps back on blur. */
  onCommit: (text: string) => boolean;
};

/** A big number you can type into. Valid text applies as you type; the rest resets on blur. */
function TimePart({ shown, accessibilityLabel, onCommit }: PartProps) {
  const theme = useTheme();
  const [text, setText] = useState<string | null>(null);
  return (
    <TextInput
      accessibilityLabel={accessibilityLabel}
      value={text ?? shown}
      onFocus={() => setText('')}
      onChangeText={(next) => {
        const clean = next.slice(0, 2);
        setText(/^[\d٠-٩۰-۹]*$/.test(clean) ? clean : '');
        if (clean) onCommit(clean);
      }}
      onBlur={() => setText(null)}
      placeholder={shown}
      placeholderTextColor={theme.textSecondary}
      keyboardType="number-pad"
      maxLength={2}
      selectionColor={theme.primary}
      style={[
        styles.part,
        { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: 'transparent' },
      ]}
      accessibilityValue={{ text: shown }}
      importantForAutofill="no"
    />
  );
}

/**
 * The reminder time picker (R13): presets in a chip row, typeable hour : minute fields side by
 * side (hour on the left in both languages) with + above and − below (hour by 1, minutes by 5), an AM/PM switch on a 12-hour clock, and the clock setting
 * (phone, 12h or 24h). Changes apply when "Done" is tapped.
 */
export function TimePickerSheet({
  visible,
  value,
  onChange,
  onDismiss,
  title,
  allowNone = true,
}: Props) {
  const { t, formatNumber } = useTranslation();
  const { preference, clock } = useTimeFormat();
  const [draft, setDraft] = useState<ReminderTime>(value ?? DEFAULT_REMINDER);

  // Each time the sheet opens it starts from the habit's current time.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(value ?? DEFAULT_REMINDER);
  }

  const two = (n: number) => `${formatNumber(Math.floor(n / 10))}${formatNumber(n % 10)}`;
  const twelve = clock === '12h';
  const reading = to12Hour(draft.hour);

  function typeHour(text: string): boolean {
    if (twelve) {
      const hour12 = parseTimePart(text, 1, 12);
      if (hour12 === null) return false;
      setDraft((d) => ({ ...d, hour: from12Hour(hour12, to12Hour(d.hour).pm) }));
      return true;
    }
    const hour = parseTimePart(text, 0, 23);
    if (hour === null) return false;
    setDraft((d) => ({ ...d, hour }));
    return true;
  }

  function typeMinute(text: string): boolean {
    const minute = parseTimePart(text, 0, 59);
    if (minute === null) return false;
    setDraft((d) => withMinute(d, minute));
    return true;
  }

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      accessibilityLabel={title ?? t('formR13.timeTitle')}
    >
      <AppText variant="heading" accessibilityRole="header">
        {title ?? t('formR13.timeTitle')}
      </AppText>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {REMINDER_PRESETS.map((preset) => (
          <Chip
            key={`${preset.hour}:${preset.minute}`}
            label={formatReminderTime(preset, clock)}
            selected={sameTime(draft, preset)}
            onPress={() => setDraft(preset)}
          />
        ))}
      </ScrollView>

      {/* Hour on the left and minute on the right in both languages, as phones show a time. */}
      <View style={[styles.fields, NUMBER_LINE_ROW]}>
        <View style={styles.timeColumn}>
          <AppText variant="label" color="textSecondary">
            {t('reminders.hour')}
          </AppText>
          <Stepper
            orientation="vertical"
            incrementLabel={t('reminders.hourUp')}
            decrementLabel={t('reminders.hourDown')}
            onIncrement={() => setDraft((d) => stepHour(d, 1))}
            onDecrement={() => setDraft((d) => stepHour(d, -1))}
          >
            <TimePart
              shown={twelve ? formatNumber(reading.hour12) : two(draft.hour)}
              accessibilityLabel={t('formR13.hourField')}
              onCommit={typeHour}
            />
          </Stepper>
        </View>
        <AppText
          variant="title"
          style={styles.colon}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          :
        </AppText>
        <View style={styles.timeColumn}>
          <AppText variant="label" color="textSecondary">
            {t('reminders.minute')}
          </AppText>
          <Stepper
            orientation="vertical"
            incrementLabel={t('reminders.minuteUp')}
            decrementLabel={t('reminders.minuteDown')}
            onIncrement={() => setDraft((d) => stepMinute(d, 1))}
            onDecrement={() => setDraft((d) => stepMinute(d, -1))}
          >
            <TimePart
              shown={two(draft.minute)}
              accessibilityLabel={t('formR13.minuteField')}
              onCommit={typeMinute}
            />
          </Stepper>
        </View>
      </View>

      {twelve ? (
        <SegmentedControl
          accessibilityLabel={t('formR13.period')}
          value={reading.pm ? 'pm' : 'am'}
          onChange={(next) => {
            if ((next === 'pm') !== reading.pm) setDraft(togglePeriod);
          }}
          options={[
            { value: 'am', label: t('time.am') },
            { value: 'pm', label: t('time.pm') },
          ]}
        />
      ) : null}

      <View style={styles.field}>
        <AppText variant="label" color="textSecondary">
          {t('formR13.clock')}
        </AppText>
        <SegmentedControl
          accessibilityLabel={t('formR13.clock')}
          value={preference}
          onChange={(next) => {
            saveTimeFormat(next);
          }}
          options={[
            { value: 'system', label: t('formR13.clockSystem') },
            { value: '12h', label: t('formR13.clock12') },
            { value: '24h', label: t('formR13.clock24') },
          ]}
        />
      </View>

      <Button
        title={t('common.done')}
        icon="check"
        size="lg"
        fullWidth
        onPress={() => {
          onChange(draft);
          onDismiss();
        }}
      />
      {allowNone ? (
        <Button
          title={t('formR13.timeNone')}
          icon="bell-off-outline"
          variant="ghost"
          fullWidth
          onPress={() => {
            onChange(null);
            onDismiss();
          }}
        />
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.one },
  fields: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  timeColumn: { alignItems: 'center', gap: Spacing.one },
  // Sits level with the numbers: below the label and the plus button.
  colon: { marginTop: Spacing.four },
  field: { flex: 1, gap: Spacing.one },
  part: {
    minWidth: 64,
    height: Sizes.field,
    textAlign: 'center',
    fontFamily: FontFamily.bold,
    fontSize: Typography.title.fontSize,
    paddingVertical: 0,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
});
