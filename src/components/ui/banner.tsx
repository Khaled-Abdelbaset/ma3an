import { Pressable, StyleSheet, View } from 'react-native';

import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { Icon, type IconName } from './icon';
import { AppText } from './text';

export type BannerTone = 'info' | 'success' | 'warning' | 'error';

export type BannerProps = {
  tone?: BannerTone;
  message: string;
  /** Adds a close button. */
  onDismiss?: () => void;
};

const ICONS: Record<BannerTone, IconName> = {
  info: 'information-outline',
  success: 'check-circle-outline',
  warning: 'alert-outline',
  error: 'alert-circle-outline',
};

/** Inline message. Errors and warnings are announced by screen readers when they appear. */
export function Banner({ tone = 'info', message, onDismiss }: BannerProps) {
  const theme = useTheme();
  const c = {
    info: { bg: theme.primarySoft, fg: theme.primaryText },
    success: { bg: theme.successSoft, fg: theme.success },
    warning: { bg: theme.warningSoft, fg: theme.warning },
    error: { bg: theme.errorSoft, fg: theme.error },
  }[tone];

  return (
    <View
      accessibilityRole={tone === 'error' || tone === 'warning' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.row, { backgroundColor: c.bg }]}
    >
      <Icon name={ICONS[tone]} size={22} color={c.fg} />
      <AppText variant="bodyStrong" style={[styles.text, { color: c.fg }]}>
        {message}
      </AppText>
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={styles.close}
        >
          <Icon name="close" size={20} color={c.fg} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.md,
  },
  text: { flex: 1 },
  close: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
    margin: -Spacing.three,
  },
});
