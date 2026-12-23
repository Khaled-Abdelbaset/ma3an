import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** One of the separate buttons under the board: Chat, Nudge, Settings. */
export function DockButton({
  icon,
  title,
  onPress,
  disabled = false,
}: {
  icon: IconName;
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.backgroundSelected }}
      style={[
        styles.button,
        { backgroundColor: theme.surface, borderColor: theme.border },
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={24} color="couple" />
      <AppText variant="label" color="coupleText" numberOfLines={1}>
        {title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    minHeight: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
    paddingVertical: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  disabled: { opacity: 0.45 },
});
