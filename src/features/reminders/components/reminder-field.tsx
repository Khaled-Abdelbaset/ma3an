import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, FormSection, SegmentedControl, Stepper } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n/use-translation';

import { getPermissionState, openPhoneSettings, type PermissionState } from '../notifications';
import {
  DEFAULT_REMINDER,
  formatReminderTime,
  REMINDER_PRESETS,
  sameTime,
  stepHour,
  stepMinute,
  type ReminderTime,
} from '../time';

type Props = {
  value: ReminderTime | null;
  onChange: (value: ReminderTime | null) => void;
};

/**
 * F19: the optional daily reminder time of a habit. A segmented off/on switch, quick-time chips
 * and an hour and a minute stepper (no native time picker, so it works in every build).
 */
export function ReminderField({ value, onChange }: Props) {
  const { t, formatNumber } = useTranslation();
  const [permission, setPermission] = useState<PermissionState>('granted');

  useEffect(() => {
    let active = true;
    getPermissionState().then((state) => active && setPermission(state));
    return () => {
      active = false;
    };
  }, []);

  const two = (n: number) => `${formatNumber(Math.floor(n / 10))}${formatNumber(n % 10)}`;

  return (
    <FormSection title={t('reminders.section')} description={t('reminders.sectionHint')}>
      <SegmentedControl
        accessibilityLabel={t('reminders.section')}
        value={value ? 'on' : 'off'}
        onChange={(next) => onChange(next === 'on' ? (value ?? DEFAULT_REMINDER) : null)}
        options={[
          { value: 'off', label: t('reminders.off'), icon: 'bell-off-outline' },
          { value: 'on', label: t('reminders.on'), icon: 'bell-outline' },
        ]}
      />

      {value ? (
        <>
          <AppText variant="display" color="primaryText" style={styles.center}>
            {formatReminderTime(value)}
          </AppText>

          <View style={styles.group}>
            <AppText variant="label" color="textSecondary">
              {t('reminders.hour')}
            </AppText>
            <Stepper
              incrementLabel={t('reminders.hourUp')}
              decrementLabel={t('reminders.hourDown')}
              onIncrement={() => onChange(stepHour(value, 1))}
              onDecrement={() => onChange(stepHour(value, -1))}
            >
              <AppText variant="title">{two(value.hour)}</AppText>
            </Stepper>
          </View>

          <View style={styles.group}>
            <AppText variant="label" color="textSecondary">
              {t('reminders.minute')}
            </AppText>
            <Stepper
              incrementLabel={t('reminders.minuteUp')}
              decrementLabel={t('reminders.minuteDown')}
              onIncrement={() => onChange(stepMinute(value, 1))}
              onDecrement={() => onChange(stepMinute(value, -1))}
            >
              <AppText variant="title">{two(value.minute)}</AppText>
            </Stepper>
          </View>

          <View style={styles.group}>
            <AppText variant="label" color="textSecondary">
              {t('reminders.quickTimes')}
            </AppText>
            <View style={styles.chips}>
              {REMINDER_PRESETS.map((preset) => (
                <Chip
                  key={`${preset.hour}:${preset.minute}`}
                  label={formatReminderTime(preset)}
                  selected={sameTime(value, preset)}
                  onPress={() => onChange(preset)}
                />
              ))}
            </View>
          </View>

          {permission === 'denied' ? (
            <View style={styles.group}>
              <AppText variant="caption" color="error">
                {t('reminders.deniedHint')}
              </AppText>
              <Button
                title={t('reminders.openSettings')}
                icon="cog-outline"
                variant="outline"
                onPress={openPhoneSettings}
              />
            </View>
          ) : null}
        </>
      ) : null}
    </FormSection>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  center: { textAlign: 'center' },
});
