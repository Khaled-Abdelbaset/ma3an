import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { DateTimeSheet } from '@/components/ui/date-time-sheet';
import { Radius, Sizes, Spacing } from '@/constants/theme';
import { formatReminderTime, parseRemindAt } from '@/features/reminders/time';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n';

import { shortDay } from '../format';
import type { DateKind } from '../logic';

/**
 * One big button onto the calendar, limited to the days that make sense, with an optional time
 * of day for a date that is an event.
 */
export function DayPicker({
  kind,
  value,
  time,
  today,
  onChange,
}: {
  kind: DateKind;
  value: string | null;
  /** `HH:MM`, or null for all day. */
  time: string | null;
  today: string;
  onChange: (day: string, time: string | null) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const { clock } = useTimeFormat();
  const timed = kind !== 'together';
  const parsed = timed ? parseRemindAt(time) : null;

  const min = kind === 'countdown' ? today : '1900-01-01';
  const max = kind === 'together' ? today : '2100-12-31';
  const day = value ? shortDay(value) : t('dates.choose');
  const label = value && parsed ? `${day} · ${formatReminderTime(parsed, clock)}` : day;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={[styles.button, { backgroundColor: theme.pill }]}
      >
        <Icon name="calendar-heart" size={28} color="coupleText" />
        <AppText variant="heading" color={value ? 'text' : 'textSecondary'}>
          {label}
        </AppText>
      </Pressable>
      {timed ? (
        <AppText variant="caption" color="textSecondary">
          {t('ourDates.timeHint')}
        </AppText>
      ) : null}
      <DateTimeSheet
        visible={open}
        mode={timed ? 'datetime' : 'date'}
        timeOptional
        time={time}
        date={value ?? today}
        min={min}
        max={max}
        onDone={(picked) => picked.date && onChange(picked.date, timed ? picked.time : time)}
        onDismiss={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: Sizes.field + Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.xl + Spacing.one,
  },
});
