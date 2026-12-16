import { StyleSheet, Switch, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

export type SwitchRowProps = {
  title: string;
  /** One quiet line under the title. */
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

/**
 * A label with an on/off switch at the end, for settings: the whole row is one control for
 * screen readers (role switch, state on/off), the switch itself carries the touch.
 */
export function SwitchRow({ title, subtitle, value, onValueChange, disabled }: SwitchRowProps) {
  const theme = useTheme();
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="switch"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      onAccessibilityTap={() => !disabled && onValueChange(!value)}
    >
      <View style={styles.titles}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: theme.border, true: theme.primary }}
        thumbColor="#FFFFFF"
        accessible={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    minHeight: 48,
  },
  titles: { flex: 1 },
});
