import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';

import { FontFamily, Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { saveTimeFormat } from '@/features/reminders/time-format-store';
import {
  DEFAULT_REMINDER,
  formatReminderTime,
  from12Hour,
  parseRemindAt,
  parseTimePart,
  to12Hour,
  toRemindAt,
  withMinute,
  type ReminderTime,
} from '@/features/reminders/time';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation, type MessageKey } from '@/i18n';
import { clampDay, monthOf } from '@/lib/calendar';
import { toLocalDateString } from '@/lib/date';
import { NUMBER_LINE_ROW } from '@/lib/rtl';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { CalendarMonth } from './calendar-month';
import { Chip } from './chip';
import { SegmentedControl } from './segmented-control';
import { SoftContext } from './soft';
import { AppText } from './text';
import { Wheel, WheelBand } from './wheel';

export type DateTimeMode = 'date' | 'time' | 'datetime';

/** `date` is the local day `YYYY-MM-DD`, `time` is `HH:MM` on a 24-hour clock. */
export type DateTimeValue = { date: string | null; time: string | null };

export type DateTimeSheetProps = {
  visible: boolean;
  mode: DateTimeMode;
  date?: string | null;
  time?: string | null;
  /** First and last day that can be chosen. */
  min?: string;
  max?: string;
  /** Where the clock opens when there is no time yet. */
  fallbackTime?: string;
  /** Offer "no time". In `time` mode it answers at once with both null. */
  timeOptional?: boolean;
  noTimeLabel?: string;
  title?: string;
  onDone: (value: DateTimeValue) => void;
  onDismiss: () => void;
};

/**
 * V6-4: Ma3an's own date and time picker, in place of the phone's. A day is one tap on a month;
 * a time is scrolled on wheels, or typed.
 */
export function DateTimeSheet(props: DateTimeSheetProps) {
  const { visible, mode, title, onDismiss } = props;
  const { t } = useTranslation();
  const label = title ?? t(mode === 'time' ? 'picker.timeTitle' : 'picker.dateTitle');
  // A fresh body per opening, so it starts from the caller's value and keeps it while closing.
  const [opening, setOpening] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setOpening(opening + 1);
      Keyboard.dismiss();
    }
  }

  return (
    // The wheels and the month take vertical and sideways drags: only the handle pulls down.
    <BottomSheet visible={visible} onDismiss={onDismiss} accessibilityLabel={label} dragFromHandle>
      <SoftContext.Provider value="rose">
        <Body key={opening} {...props} title={label} />
      </SoftContext.Provider>
    </BottomSheet>
  );
}

function Body({
  mode,
  date,
  time,
  min = '1900-01-01',
  max = '2100-12-31',
  fallbackTime,
  timeOptional = false,
  noTimeLabel,
  title,
  onDone,
  onDismiss,
}: DateTimeSheetProps) {
  const { t, formatNumber } = useTranslation();
  const { clock } = useTimeFormat();
  const today = toLocalDateString();
  const fallback = parseRemindAt(fallbackTime) ?? DEFAULT_REMINDER;

  const [day, setDay] = useState(() => clampDay(date ?? today, min, max));
  const [shown, setShown] = useState(() => monthOf(day));
  const [jumping, setJumping] = useState(false);
  const [picked, setPicked] = useState<ReminderTime | null>(
    () => parseRemindAt(time) ?? (mode === 'time' || !timeOptional ? fallback : null),
  );
  const [tab, setTab] = useState<'date' | 'time'>(mode === 'time' ? 'time' : 'date');

  const finish = (value: DateTimeValue) => {
    onDone(value);
    onDismiss();
  };

  const [, month, dayOfMonth] = day.split('-').map(Number);

  return (
    <>
      <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
        {title}
      </AppText>

      {mode === 'datetime' ? (
        <View style={styles.tabs}>
          <Chip
            icon="calendar-heart"
            label={`${formatNumber(dayOfMonth)} ${t(`moods.month.${month}` as MessageKey)}`}
            selected={tab === 'date'}
            onPress={() => setTab('date')}
          />
          <Chip
            icon="clock-outline"
            label={picked ? formatReminderTime(picked, clock) : t('picker.time')}
            selected={tab === 'time'}
            onPress={() => {
              setPicked(picked ?? fallback);
              setJumping(false);
              setTab('time');
            }}
          />
        </View>
      ) : null}

      {tab === 'date' ? (
        <CalendarMonth
          selected={day}
          today={today}
          min={min}
          max={max}
          onSelect={setDay}
          shown={shown}
          onShow={setShown}
          jumping={jumping}
          onJumping={setJumping}
        />
      ) : (
        <TimeChoice
          value={picked ?? fallback}
          onChange={(change) => setPicked((current) => change(current ?? fallback))}
        />
      )}

      <Button
        title={t(jumping ? 'picker.showDays' : 'common.done')}
        icon="check"
        size="lg"
        fullWidth
        onPress={() => {
          // Choosing a month is not yet choosing a day.
          if (jumping) return setJumping(false);
          finish({
            date: mode === 'time' ? null : day,
            time: mode !== 'date' && picked ? toRemindAt(picked)!.slice(0, 5) : null,
          });
        }}
      />
      {timeOptional && tab === 'time' ? (
        <Button
          title={noTimeLabel ?? t('picker.noTime')}
          variant="ghost"
          fullWidth
          onPress={() => {
            if (mode === 'time') return finish({ date: null, time: null });
            setPicked(null);
            setTab('date');
          }}
        />
      ) : null}
    </>
  );
}

type TimeChoiceProps = {
  value: ReminderTime;
  onChange: (change: (current: ReminderTime) => ReminderTime) => void;
};

/** The time on wheels (hour, minute, AM or PM), or typed, where the clock setting also lives. */
function TimeChoice({ value, onChange }: TimeChoiceProps) {
  const { t, formatNumber } = useTranslation();
  const { preference, clock } = useTimeFormat();
  const [typing, setTyping] = useState(false);

  const two = (n: number) => `${formatNumber(Math.floor(n / 10))}${formatNumber(n % 10)}`;
  const twelve = clock === '12h';
  const reading = to12Hour(value.hour);
  const hours = Array.from({ length: twelve ? 12 : 24 }, (_, i) =>
    twelve ? formatNumber(i + 1) : two(i),
  );
  const minutes = Array.from({ length: 60 }, (_, i) => two(i));

  const setPeriod = (pm: boolean) =>
    onChange((c) => ({ ...c, hour: from12Hour(to12Hour(c.hour).hour12, pm) }));

  function typeHour(text: string) {
    const hour = parseTimePart(text, twelve ? 1 : 0, twelve ? 12 : 23);
    if (hour === null) return;
    onChange((c) => ({ ...c, hour: twelve ? from12Hour(hour, to12Hour(c.hour).pm) : hour }));
  }

  function typeMinute(text: string) {
    const minute = parseTimePart(text, 0, 59);
    if (minute !== null) onChange((c) => withMinute(c, minute));
  }

  return (
    <View style={styles.time}>
      {typing ? (
        <>
          {/* Hour on the left and minute on the right in both languages, as phones show a time. */}
          <View style={[styles.fields, NUMBER_LINE_ROW]}>
            <TimeField
              shown={twelve ? formatNumber(reading.hour12) : two(value.hour)}
              label={t('formR13.hourField')}
              onText={typeHour}
            />
            <AppText variant="title">:</AppText>
            <TimeField
              shown={two(value.minute)}
              label={t('formR13.minuteField')}
              onText={typeMinute}
            />
          </View>
          {twelve ? (
            <SegmentedControl
              accessibilityLabel={t('formR13.period')}
              value={reading.pm ? 'pm' : 'am'}
              onChange={(next) => setPeriod(next === 'pm')}
              options={[
                { value: 'am', label: t('time.am') },
                { value: 'pm', label: t('time.pm') },
              ]}
            />
          ) : null}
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
        </>
      ) : (
        // Keyed by the clock: a wheel reads its starting row only once.
        <View key={clock} style={NUMBER_LINE_ROW}>
          <WheelBand />
          <Wheel
            label={t('reminders.hour')}
            items={hours}
            index={twelve ? reading.hour12 - 1 : value.hour}
            onChange={(i) =>
              onChange((c) => ({
                ...c,
                hour: twelve ? from12Hour(i + 1, to12Hour(c.hour).pm) : i,
              }))
            }
          />
          <Wheel
            label={t('reminders.minute')}
            items={minutes}
            index={value.minute}
            onChange={(i) => onChange((c) => withMinute(c, i))}
          />
          {twelve ? (
            <Wheel
              label={t('formR13.period')}
              items={[t('time.am'), t('time.pm')]}
              index={reading.pm ? 1 : 0}
              onChange={(i) => setPeriod(i === 1)}
            />
          ) : null}
        </View>
      )}
      <Button
        title={t(typing ? 'picker.scroll' : 'picker.type')}
        icon={typing ? 'gesture-swipe-vertical' : 'keyboard-outline'}
        variant="ghost"
        onPress={() => {
          Keyboard.dismiss();
          setTyping(!typing);
        }}
      />
    </View>
  );
}

/** A big number to type. Valid text applies as it is typed; the rest resets on blur. */
function TimeField({
  shown,
  label,
  onText,
}: {
  shown: string;
  label: string;
  onText: (text: string) => void;
}) {
  const theme = useTheme();
  const [text, setText] = useState<string | null>(null);
  return (
    <TextInput
      accessibilityLabel={label}
      accessibilityValue={{ text: shown }}
      value={text ?? shown}
      onFocus={() => setText('')}
      onChangeText={(next) => {
        const clean = next.slice(0, 2);
        setText(/^[\d٠-٩۰-۹]*$/.test(clean) ? clean : '');
        if (clean) onText(clean);
      }}
      onBlur={() => setText(null)}
      placeholder={shown}
      placeholderTextColor={theme.textSecondary}
      keyboardType="number-pad"
      maxLength={2}
      selectionColor={theme.couple}
      importantForAutofill="no"
      style={[styles.field, { color: theme.text, backgroundColor: theme.pill }]}
    />
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
  time: { gap: Spacing.two },
  fields: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  field: {
    minWidth: 88,
    height: Sizes.field + Spacing.three,
    textAlign: 'center',
    fontFamily: FontFamily.bold,
    fontSize: Typography.title.fontSize,
    paddingVertical: 0,
    borderRadius: Radius.lg,
  },
});
