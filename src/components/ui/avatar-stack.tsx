import { StyleSheet, View } from 'react-native';

import { Sizes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format';

import { Avatar } from './avatar';
import { AppText } from './text';

export type StackPerson = { name: string; uri?: string | null; done?: boolean };

export type AvatarStackProps = {
  people: readonly StackPerson[];
  /** Avatar diameter in dp. */
  size?: number;
  /** How many faces to show before "+n". Default 5. */
  max?: number;
  /** Spoken summary, e.g. "3 of 5 finished". */
  accessibilityLabel?: string;
};

/** How many faces show and how many hide behind "+n". At most one face is swapped for the chip. */
export function splitStack(total: number, max = 5): { shown: number; hidden: number } {
  if (total <= max) return { shown: total, hidden: 0 };
  return { shown: max, hidden: total - max };
}

/**
 * Overlapping avatars with a "+n" chip. Overlap uses a negative start margin, so it mirrors in
 * right-to-left on its own. Used for groups (up to 5 faces) and the couple's two faces.
 */
export function AvatarStack({
  people,
  size = Sizes.partnerAvatar,
  max = 5,
  accessibilityLabel,
}: AvatarStackProps) {
  const theme = useTheme();
  const { shown, hidden } = splitStack(people.length, max);
  const overlap = Math.round(size * 0.3);

  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      style={styles.row}
    >
      {people.slice(0, shown).map((person, index) => (
        <View
          key={`${person.name}-${index}`}
          style={[
            styles.ring,
            {
              borderRadius: (size + 4) / 2,
              borderColor: theme.surface,
              marginStart: index === 0 ? 0 : -overlap,
            },
          ]}
        >
          <Avatar name={person.name} uri={person.uri} size={size} done={person.done} />
        </View>
      ))}
      {hidden > 0 ? (
        <View
          style={[
            styles.more,
            {
              width: size + 4,
              height: size + 4,
              borderRadius: (size + 4) / 2,
              backgroundColor: theme.surfaceSoft,
              borderColor: theme.surface,
              marginStart: -overlap,
            },
          ]}
        >
          <AppText variant="label" color="textSecondary" style={{ fontSize: 12, lineHeight: 16 }}>
            {`+${formatNumber(hidden)}`}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderWidth: 2 },
  more: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
