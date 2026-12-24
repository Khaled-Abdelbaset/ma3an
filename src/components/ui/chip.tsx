import { Pressable, StyleSheet } from 'react-native';

import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { useSoft } from './soft';
import { AppText } from './text';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
};

/** A pill filter/option. Looks 32dp tall; hitSlop brings the touch target to 48dp. */
export function Chip({ label, selected = false, onPress, icon }: ChipProps) {
  const theme = useTheme();
  const soft = useSoft();
  const fg = selected ? (soft ? theme.onBlush : theme.onPrimary) : theme.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={hitSlopFor(Sizes.chip)}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.primary : theme.surface,
          borderColor: selected ? theme.primary : theme.border,
        },
        soft && { borderWidth: 0, backgroundColor: selected ? theme.blush : theme.pill },
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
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
    height: Sizes.chip,
    paddingHorizontal: Spacing.snug,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
});
