import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { GradientFill } from '@/lib/gradient-fill';
import { usePressScale } from '@/lib/motion';

import { Glow } from './glow';
import { Icon, type IconName } from './icon';
import { AppText } from './text';
import { useWarm } from './warm';

export type WarmButtonProps = {
  title: string;
  onPress: () => void;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Overrides the spoken label; defaults to the title. */
  accessibilityLabel?: string;
};

/** The one main action of a warm screen: a rose pill with a soft glow around it. */
export function WarmButton({
  title,
  onPress,
  icon,
  loading = false,
  disabled = false,
  accessibilityLabel,
}: WarmButtonProps) {
  const warm = useWarm();
  const press = usePressScale();
  const inactive = disabled || loading;
  return (
    <Animated.View style={[press.style, disabled && styles.off]}>
      {disabled ? null : <Glow color={warm.roseGlow} opacity={0.6} style={styles.glow} />}
      <Pressable
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled: inactive, busy: loading }}
        style={styles.pill}
      >
        <GradientFill colors={[warm.buttonTop, warm.buttonBottom]} />
        <View style={styles.content}>
          {loading ? (
            <ActivityIndicator color={warm.onButton} />
          ) : (
            <>
              {icon ? <Icon name={icon} size={20} color={warm.onButton} /> : null}
              <AppText
                variant="label"
                style={{ color: warm.onButton, fontSize: Typography.bodyStrong.fontSize }}
              >
                {title}
              </AppText>
            </>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  off: { opacity: 0.45 },
  glow: { width: '112%', height: '200%', top: '-50%', left: '-6%' },
  pill: {
    minHeight: Sizes.buttonPrimary,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
