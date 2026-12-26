import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { DateTimeSheet } from '@/components/ui/date-time-sheet';
import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { dateFields, pickerValue, timeFields, type AnswerFields as Fields } from '../logic';

type Props = {
  label: string;
  value: Fields;
  onChange: (value: Fields) => void;
  withTime: boolean;
  error?: string;
};

type PickerButtonProps = {
  icon: IconName;
  label: string;
  /** The chosen value, or the invitation to choose one. */
  shown: string;
  chosen: boolean;
  onPress: () => void;
};

function PickerButton({ icon, label, shown, chosen, onPress }: PickerButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${shown}`}
      onPress={onPress}
      style={[styles.button, { backgroundColor: theme.pill }]}
    >
      <Icon name={icon} size={28} color="coupleText" />
      <AppText variant="heading" color={chosen ? 'text' : 'textSecondary'} style={styles.shown}>
        {shown}
      </AppText>
    </Pressable>
  );
}

/** A date chosen on a calendar, with a clock for the time when asked. */
export function AnswerFields({ label, value, onChange, withTime, error }: Props) {
  const { t, formatNumber } = useTranslation();
  const [picking, setPicking] = useState<'date' | 'time'>('date');
  const [open, setOpen] = useState(false);
  const show = (which: 'date' | 'time') => {
    setPicking(which);
    setOpen(true);
  };
  const two = (n: number) => `${formatNumber(Math.floor(n / 10))}${formatNumber(n % 10)}`;
  // Digit by digit, so a year never gets a thousands separator.
  const digits = (text: string) => [...text].map((d) => formatNumber(Number(d))).join('');

  const dateShown = value.year
    ? `${digits(value.day)} / ${digits(value.month)} / ${digits(value.year)}`
    : t('roomLock.chooseDate');
  const timeShown = value.hour
    ? `${two(Number(value.hour))}:${two(Number(value.minute))}`
    : t('roomLock.chooseTime');

  return (
    <View style={styles.group}>
      <AppText variant="bodyStrong">{label}</AppText>
      <PickerButton
        icon="calendar-heart"
        label={t('roomLock.field.date')}
        shown={dateShown}
        chosen={!!value.year}
        onPress={() => show('date')}
      />
      {withTime ? (
        <PickerButton
          icon="clock-outline"
          label={t('roomLock.field.time')}
          shown={timeShown}
          chosen={!!value.hour}
          onPress={() => show('time')}
        />
      ) : null}
      <DateTimeSheet
        visible={open}
        mode={picking}
        {...pickerValue(value)}
        fallbackTime="12:00"
        onDone={({ date, time }) =>
          onChange({
            ...value,
            ...(date ? dateFields(date) : null),
            ...(time ? timeFields(time) : null),
          })
        }
        onDismiss={() => setOpen(false)}
      />
      {error ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: Sizes.field + Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.xl + Spacing.one,
  },
  shown: { flex: 1 },
});
