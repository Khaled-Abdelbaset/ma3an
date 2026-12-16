import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n/use-translation';

import { getPermissionState, openPhoneSettings, type PermissionState } from '../notifications';
import { formatReminderTime, type ReminderTime } from '../time';
import { TimePickerSheet } from './time-picker-sheet';

type Props = {
  value: ReminderTime | null;
  onChange: (value: ReminderTime | null) => void;
};

/**
 * F19 / R13: the optional daily reminder of a habit as one compact chip. Tapping it opens the
 * time picker sheet; "Off" is the state with no reminder.
 */
export function ReminderField({ value, onChange }: Props) {
  const { t } = useTranslation();
  const { clock } = useTimeFormat();
  const [permission, setPermission] = useState<PermissionState>('granted');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getPermissionState().then((state) => active && setPermission(state));
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <AppText variant="label" color="textSecondary" style={styles.label}>
          {t('formR13.remind')}
        </AppText>
        <Chip
          icon={value ? 'clock-outline' : 'bell-off-outline'}
          label={value ? formatReminderTime(value, clock) : t('formR13.remindOff')}
          selected={!!value}
          onPress={() => setOpen(true)}
        />
      </View>
      {value && permission === 'denied' ? (
        <View style={styles.hint}>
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
      <TimePickerSheet
        visible={open}
        value={value}
        onChange={onChange}
        onDismiss={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { width: 72 },
  hint: { gap: Spacing.two },
});
