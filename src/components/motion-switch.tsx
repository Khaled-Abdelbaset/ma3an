import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { useMotionPreferences } from '@/lib/motion/settings';

/** Haptics on/off and UI sounds on/off. Saved on the device and applied at once, like the theme. */
export function MotionSwitch() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { haptics, sounds, setHaptics, setSounds } = useMotionPreferences();
  const track = { false: theme.border, true: theme.primary };

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="bodyStrong">{t('motionP5.haptics')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('motionP5.hapticsHint')}
          </AppText>
        </View>
        <Switch
          value={haptics}
          onValueChange={(on) => void setHaptics(on)}
          trackColor={track}
          accessibilityLabel={t('motionP5.haptics')}
        />
      </View>
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="bodyStrong">{t('motionP5.sounds')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('motionP5.soundsHint')}
          </AppText>
        </View>
        <Switch
          value={sounds}
          onValueChange={(on) => void setSounds(on)}
          trackColor={track}
          accessibilityLabel={t('motionP5.sounds')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1 },
});
