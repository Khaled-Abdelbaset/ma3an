import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { DateTimeSheet } from '@/components/ui/date-time-sheet';
import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { shortDay } from '../format';
import type { DateKind } from '../logic';

/** One big button onto the calendar, limited to the days that make sense. */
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
  const [open, setOpen] = useState(false);

  const min = kind === 'countdown' ? today : '1900-01-01';
  const max = kind === 'together' ? today : '2100-12-31';
  const label = value ? shortDay(value) : t('dates.choose');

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
      <DateTimeSheet
        visible={open}
        mode="date"
        date={value ?? today}
        min={min}
        max={max}
        onDone={({ date }) => date && onChange(date)}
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
