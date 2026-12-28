import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { useSoftTone } from './soft';
import { AppText } from './text';

export type SegmentOption<T extends string> = { value: T; label: string; icon?: IconName };

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Spoken name of the whole group, e.g. "Type". */
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Shows each option's icon alone; its label is still spoken. */
  iconOnly?: boolean;
};

/** Two to four mutually exclusive options in one pill-shaped track. The chosen one is raised. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  disabled = false,
  iconOnly = false,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const tone = useSoftTone();
  const soft = tone !== null;
  const rose = tone === 'rose';
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.track,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        soft && styles.softTrack,
      ]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const fill = rose ? theme.blush : theme.primary;
        const fg = selected ? (rose ? theme.onBlush : theme.onPrimary) : theme.text;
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
              { backgroundColor: selected ? fill : 'transparent' },
              soft && styles.softSegment,
              disabled && styles.disabled,
            ]}
          >
            {option.icon ? <Icon name={option.icon} size={iconOnly ? 22 : 16} color={fg} /> : null}
            {iconOnly && option.icon ? null : (
              <AppText variant="label" style={{ color: fg }}>
                {option.label}
              </AppText>
            )}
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
  softTrack: { borderWidth: 0, borderRadius: Radius.pill },
  softSegment: { borderRadius: Radius.pill },
  disabled: { opacity: 0.5 },
});
