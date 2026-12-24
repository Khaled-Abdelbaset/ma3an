import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import { shortDay } from '../format';
import type { DateKind } from '../logic';

function localDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12, 0);
}

/** One big button onto the phone's calendar, limited to the days that make sense. */
export function DayPicker({
  kind,
  value,
  today,
  onChange,
}: {
  kind: DateKind;
  value: string | null;
  today: string;
  onChange: (day: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scheme = useColorScheme();
  const [open, setOpen] = useState(false);

  const min = kind === 'countdown' ? today : '1900-01-01';
  const max = kind === 'together' ? today : '2100-12-31';
  const shown = value ?? today;
  const start = shown < min ? min : shown > max ? max : shown;
  const label = value ? shortDay(value) : t('dates.choose');

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={[styles.button, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <Icon name="calendar-heart" size={28} color="coupleText" />
        <AppText variant="heading" color={value ? 'text' : 'textSecondary'}>
          {label}
        </AppText>
      </Pressable>
      {open ? (
        <DateTimePicker
          mode="date"
          presentation="dialog"
          value={localDate(start)}
          minimumDate={localDate(min)}
          maximumDate={localDate(max)}
          accentColor={theme.primary}
          themeVariant={scheme}
          onValueChange={(_event, date) => {
            setOpen(false);
            onChange(toLocalDateString(date));
          }}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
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
    borderWidth: 1,
    borderRadius: Radius.md,
  },
});
