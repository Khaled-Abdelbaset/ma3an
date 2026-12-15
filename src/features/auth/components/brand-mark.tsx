import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius, Spacing, elevation } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Two overlapping circles ("together") on a deep-green tile. Built from Views, no assets. */
export function BrandMark({ size = 64 }: { size?: number }) {
  const theme = useTheme();
  const dot = size * 0.4;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.3, backgroundColor: theme.primary },
        elevation('mid'),
      ]}
    >
      <View style={styles.pair}>
        <View
          style={{
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: theme.onPrimary,
          }}
        />
        <View
          style={{
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            marginStart: -dot * 0.35,
            backgroundColor: theme.accentSoft,
            opacity: 0.9,
          }}
        />
      </View>
    </View>
  );
}

/** Mark plus the app name and the value line. */
export function BrandHeader({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.header} accessible accessibilityRole="header">
      <BrandMark size={compact ? 48 : 72} />
      <AppText variant={compact ? 'title' : 'display'} style={styles.center}>
        {t('common.appName')}
      </AppText>
      {compact ? null : (
        <AppText variant="body" color="textSecondary" style={styles.center}>
          {t('authUi.tagline')}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.xl },
  pair: { flexDirection: 'row', alignItems: 'center' },
  header: { alignItems: 'center', gap: Spacing.two },
  center: { textAlign: 'center' },
});
