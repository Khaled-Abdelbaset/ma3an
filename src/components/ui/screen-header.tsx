import { I18nManager, Pressable, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { MinTarget, Spacing } from '@/constants/theme';
import { t } from '@/i18n';

import { Icon } from './icon';
import { AppText } from './text';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Shows a back arrow at the start edge. */
  onBack?: () => void;
  /** Content at the end edge: an icon button, an avatar... */
  trailing?: ReactNode;
};

export function ScreenHeader({ title, subtitle, onBack, trailing }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={styles.back}
        >
          {/* The arrow points toward the start edge, which is right in RTL. */}
          <Icon name={I18nManager.isRTL ? 'arrow-right' : 'arrow-left'} size={24} />
        </Pressable>
      ) : null}
      <View style={styles.titles}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: MinTarget },
  back: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginStart: -Spacing.two,
  },
  titles: { flex: 1 },
});
