import { Pressable, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { MinTarget, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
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

/** The top of a screen: title, optional subtitle, a back arrow that follows the reading direction, and a trailing slot. */
export function ScreenHeader({ title, subtitle, onBack, trailing }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={hitSlopFor(Sizes.iconButton)}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={styles.back}
        >
          {/* Points toward the start edge: Icon flips arrow-left to point right in RTL. */}
          <Icon name="arrow-left" size={24} />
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
    width: Sizes.iconButton,
    height: Sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    marginStart: -Spacing.two,
  },
  titles: { flex: 1 },
});
