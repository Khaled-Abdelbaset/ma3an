import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n';

import { answerToDate, dateFields, timeFields, type AnswerFields as Fields } from '../logic';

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
      style={[styles.button, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Icon name={icon} size={28} color="coupleText" />
      <AppText variant="heading" color={chosen ? 'text' : 'textSecondary'} style={styles.shown}>
        {shown}
      </AppText>
    </Pressable>
  );
}

/** A date chosen on the phone's calendar, with a clock for the time when asked. */
export function AnswerFields({ label, value, onChange, withTime, error }: Props) {
  const { t, formatNumber } = useTranslation();
  const theme = useTheme();
  const scheme = useColorScheme();
  const { clock } = useTimeFormat();
  const [open, setOpen] = useState<'date' | 'time' | null>(null);

  const picked = answerToDate(value);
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
        onPress={() => setOpen('date')}
      />
      {withTime ? (
        <PickerButton
          icon="clock-outline"
          label={t('roomLock.field.time')}
          shown={timeShown}
          chosen={!!value.hour}
          onPress={() => setOpen('time')}
        />
      ) : null}
      {open ? (
        <DateTimePicker
          mode={open}
          presentation="dialog"
          value={picked}
          minimumDate={open === 'date' ? new Date(1900, 0, 1) : undefined}
          maximumDate={open === 'date' ? new Date(2100, 11, 31) : undefined}
          is24Hour={clock === '24h'}
          accentColor={theme.primary}
          themeVariant={scheme}
          onValueChange={(_event, date) => {
            setOpen(null);
            onChange({ ...value, ...(open === 'date' ? dateFields(date) : timeFields(date)) });
          }}
          onDismiss={() => setOpen(null)}
        />
      ) : null}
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
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  shown: { flex: 1 },
});
