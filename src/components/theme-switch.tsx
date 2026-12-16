import { StyleSheet, View } from 'react-native';

import { AppText, SegmentedControl } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useThemePreference } from '@/hooks/theme-context';
import { useTranslation } from '@/i18n/use-translation';
import { THEME_PREFERENCES, type ThemePreference } from '@/lib/theme-preference';

/** Light, Dark or Follow phone. Saved on the device and applied at once (no restart). */
export function ThemeSwitch() {
  const { t } = useTranslation();
  const { preference, setPreference } = useThemePreference();
  const label: Record<ThemePreference, string> = {
    system: t('theme.system'),
    light: t('theme.light'),
    dark: t('theme.dark'),
  };

  return (
    <View style={styles.box}>
      <SegmentedControl
        accessibilityLabel={t('theme.title')}
        value={preference}
        onChange={(value) => void setPreference(value)}
        options={THEME_PREFERENCES.map((value) => ({ value, label: label[value] }))}
      />
      <AppText variant="caption" color="textSecondary">
        {t('theme.hint')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: Spacing.two } });
