import { useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SpaceType } from '@/features/spaces/types';
import { spaceAccent } from '@/lib/space-accent';

import { SOFT_RADIUS, WarmContext, useSoftTone } from './soft';
import { AppText } from './text';
import { useWarm } from './warm';

export type ListRowProps = {
  /** Start edge: a check circle, an avatar stack... */
  leading?: ReactNode;
  title: string;
  /** One quiet line under the title (caption). Leave out to keep the row calm. */
  subtitle?: string;
  /** End edge: the partner's avatar, a count, a chevron... */
  trailing?: ReactNode;
  /** Row height in dp. Default is the habit row, 60. */
  height?: number;
  /** Soft tint of a space type, for "both done" (couple) or the type of a space. */
  accent?: SpaceType;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * The one row shape of the app: radius 14, 12dp padding, `height` 60 (habit), 56 (space) or 48
 * (personal). Title on one line; everything else is optional. Tapping the row is separate from
 * tapping a control inside `leading` / `trailing`.
 */
export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  height = Sizes.habitRow,
  accent,
  onPress,
  onLongPress,
  accessibilityLabel,
  style,
}: ListRowProps) {
  const theme = useTheme();
  const tone = useSoftTone();
  // Outside the Room a row is open (no box); only a tinted one is filled.
  const plain = tone === 'teal' ? 'transparent' : theme.surface;
  const inWarm = useContext(WarmContext);
  const warm = useWarm();
  // On a warm screen a row is a see-through card; a couple's is the rose one.
  const tint = inWarm
    ? accent
      ? warm.cardSelected
      : warm.card
    : accent
      ? spaceAccent(accent, theme).soft
      : plain;
  const body = (
    <>
      {leading}
      <View style={styles.titles}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </>
  );
  const base = [
    styles.row,
    { minHeight: height, backgroundColor: tint, borderColor: theme.border },
    tone !== null && { borderWidth: 0, borderRadius: SOFT_RADIUS },
    style,
  ];

  if (!onPress && !onLongPress) return <View style={base}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [base, pressed && { opacity: 0.9 }]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.one,
    borderRadius: Radius.row,
    borderWidth: StyleSheet.hairlineWidth,
  },
  titles: { flex: 1 },
});
