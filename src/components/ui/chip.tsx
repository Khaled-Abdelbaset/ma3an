import { Pressable, StyleSheet } from 'react-native';

import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { AppText } from './text';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
};

/** A pill filter/option. Looks 40dp tall; hitSlop brings the touch target to 48dp. */
export function Chip({ label, selected = false, onPress, icon }: ChipProps) {
  const theme = useTheme();
  const fg = selected ? theme.onPrimary : theme.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={(MinTarget - 40) / 2}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.primary : theme.surface,
          borderColor: selected ? theme.primary : theme.border,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <AppText variant="label" style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    height: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
});
