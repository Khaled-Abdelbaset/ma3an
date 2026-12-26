import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Chip, Icon } from '@/components/ui';
import { DateTimeSheet } from '@/components/ui/date-time-sheet';
import { Spacing } from '@/constants/theme';
import { toRemindAt } from '@/features/reminders/time';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { clockText, monthName, yearText } from '../format';
import { FIRST_DAY, LAST_DAY, firstOpeningDay, shiftDay } from '../logic';
import { INK, Paper } from './paper';

/** A calendar page to tap, with the days people reach for most as shortcuts. */
export function DayChoice({
  letter,
  value,
  today,
  onChange,
  time,
  onTime,
}: {
  letter: boolean;
  value: string | null;
  today: string;
  onChange: (day: string) => void;
  /** `HH:MM`, or null when none is wanted. A letter is not asked for one. */
  time: string | null;
  onTime: (time: string | null) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [timing, setTiming] = useState(false);

  const min = letter ? firstOpeningDay(today) : FIRST_DAY;
  const shortcuts = letter
    ? [
        { label: t('memories.flow.day.tomorrow'), day: min },
        { label: t('memories.flow.day.month'), day: shiftDay(today, { months: 1 }) },
        { label: t('memories.flow.day.year'), day: shiftDay(today, { months: 12 }) },
      ]
    : [
        { label: t('memories.flow.day.today'), day: today },
        { label: t('memories.flow.day.yesterday'), day: shiftDay(today, { days: -1 }) },
      ];
  const [year, month, date] = (value ?? today).split('-').map(Number);

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          value
            ? `${formatNumber(date)} ${monthName(month)} ${yearText(year)}`
            : t('memories.flow.day.pick')
        }
        onPress={() => setOpen(true)}
      >
        <Paper tilt={-2} style={styles.page}>
          {value ? (
            <>
              <AppText variant="heading" style={{ color: INK.rose }}>
                {monthName(month)}
              </AppText>
              <AppText variant="display" style={styles.number}>
                {formatNumber(date)}
              </AppText>
              <AppText style={{ color: INK.soft }}>{yearText(year)}</AppText>
            </>
          ) : (
            <>
              <Icon name="calendar-heart" size={48} color={INK.rose} />
              <AppText style={{ color: INK.ink }}>{t('memories.flow.day.pick')}</AppText>
            </>
          )}
        </Paper>
      </Pressable>
      <AppText variant="caption" color="textSecondary">
        {t('memories.flow.day.tapHint')}
      </AppText>
      <View style={styles.chips}>
        {shortcuts.map((shortcut) => (
          <Chip
            key={shortcut.day}
            label={shortcut.label}
            selected={value === shortcut.day}
            onPress={() => onChange(shortcut.day)}
          />
        ))}
      </View>
      {letter ? null : (
        <>
          <Chip
            icon="clock-outline"
            label={time ? clockText(time) : t('memories.flow.day.addTime')}
            selected={!!time}
            onPress={() => setTiming(true)}
          />
          <DateTimeSheet
            visible={timing}
            mode="time"
            time={time}
            fallbackTime={toRemindAt({ hour: new Date().getHours(), minute: 0 })?.slice(0, 5)}
            timeOptional
            onDone={(picked) => onTime(picked.time)}
            onDismiss={() => setTiming(false)}
          />
        </>
      )}
      <DateTimeSheet
        visible={open}
        mode="date"
        date={value ?? min}
        min={min}
        max={LAST_DAY}
        onDone={({ date }) => date && onChange(date)}
        onDismiss={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.snug },
  page: { alignItems: 'center', minWidth: 190, paddingVertical: Spacing.four },
  number: { color: INK.ink, fontSize: 56, lineHeight: 72 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
});
