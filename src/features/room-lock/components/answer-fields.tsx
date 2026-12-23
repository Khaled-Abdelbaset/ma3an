import { StyleSheet, View } from 'react-native';

import { AppText, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { AnswerFields as Fields } from '../logic';

type Props = {
  label: string;
  value: Fields;
  onChange: (value: Fields) => void;
  withTime: boolean;
  error?: string;
};

/** A date as three number fields (day, month, year), with hour and minute when asked. */
export function AnswerFields({ label, value, onChange, withTime, error }: Props) {
  const { t } = useTranslation();
  const field = (key: keyof Fields, maxLength: number) => (
    <View style={key === 'year' ? styles.year : styles.field}>
      <TextField
        label={t(`roomLock.field.${key}`)}
        value={value[key]}
        onChangeText={(text) => onChange({ ...value, [key]: text })}
        keyboardType="number-pad"
        maxLength={maxLength}
        autoComplete="off"
        importantForAutofill="no"
      />
    </View>
  );

  return (
    <View style={styles.group}>
      <AppText variant="bodyStrong">{label}</AppText>
      <View style={styles.row}>
        {field('day', 2)}
        {field('month', 2)}
        {field('year', 4)}
      </View>
      {withTime ? (
        <>
          <View style={styles.row}>
            {field('hour', 2)}
            {field('minute', 2)}
          </View>
          <AppText variant="caption" color="textSecondary">
            {t('roomLock.hour24')}
          </AppText>
        </>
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
  row: { flexDirection: 'row', gap: Spacing.two },
  field: { flex: 1 },
  year: { flex: 2 },
});
