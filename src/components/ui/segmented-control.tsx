import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { AppText } from './text';

export type SegmentOption<T extends string> = { value: T; label: string; icon?: IconName };

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Spoken name of the whole group, e.g. "Type". */
  accessibilityLabel?: string;
  disabled?: boolean;
};

/** Two to four mutually exclusive options in one pill-shaped track. The chosen one is raised. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  disabled = false,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.track,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const fg = selected ? theme.onPrimary : theme.text;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            hitSlop={{ top: hitSlopFor(Sizes.button), bottom: hitSlopFor(Sizes.button) }}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              { backgroundColor: selected ? theme.primary : 'transparent' },
              disabled && styles.disabled,
            ]}
          >
            {option.icon ? <Icon name={option.icon} size={16} color={fg} /> : null}
            <AppText variant="label" style={{ color: fg }}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: Spacing.one,
    gap: Spacing.one,
    borderRadius: Radius.md + Spacing.one,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    minHeight: Sizes.button - Spacing.one,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
  },
  disabled: { opacity: 0.5 },
});
