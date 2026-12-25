import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Chip, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format';

import { monthName, yearText } from '../format';
import { FIRST_DAY, LAST_DAY, firstOpeningDay, shiftDay } from '../logic';
import { INK, Paper } from './paper';

function localDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12, 0);
}

/** A calendar page to tap, with the days people reach for most as shortcuts. */
export function DayChoice({
  letter,
  value,
  today,
  onChange,
}: {
  letter: boolean;
  value: string | null;
  today: string;
  onChange: (day: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scheme = useColorScheme();
  const [open, setOpen] = useState(false);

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
  const shown = value ?? min;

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
      {open ? (
        <DateTimePicker
          mode="date"
          presentation="dialog"
          value={localDate(shown < min ? min : shown)}
          minimumDate={localDate(min)}
          maximumDate={localDate(LAST_DAY)}
          accentColor={theme.primary}
          themeVariant={scheme}
          onValueChange={(_event, picked) => {
            setOpen(false);
            onChange(toLocalDateString(picked));
          }}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.snug },
  page: { alignItems: 'center', minWidth: 190, paddingVertical: Spacing.four },
  number: { color: INK.ink, fontSize: 56, lineHeight: 72 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
});
