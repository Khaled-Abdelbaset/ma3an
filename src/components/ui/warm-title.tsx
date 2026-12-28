import { Pressable, StyleSheet, View } from 'react-native';

import { MinTarget, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { t } from '@/i18n';

import { Icon } from './icon';
import { AppText } from './text';

/** A centred title with a short line under it, and a back arrow at the start edge. */
export function WarmTitle({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={hitSlopFor(Sizes.iconButton)}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={styles.back}
        >
          <Icon name="arrow-left" size={24} />
        </Pressable>
      ) : null}
      <View style={styles.titles}>
        <AppText variant="title" accessibilityRole="header" style={styles.center}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textSecondary" style={styles.center}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { minHeight: MinTarget },
  back: {
    alignSelf: 'flex-start',
    width: Sizes.iconButton,
    height: Sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    marginStart: -Spacing.two,
  },
  titles: { alignItems: 'center', gap: Spacing.one },
  center: { textAlign: 'center' },
});
