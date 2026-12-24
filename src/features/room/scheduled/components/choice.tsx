import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  icon: IconName;
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
};

/** One big answer to the screen's question. */
export function Choice({ icon, title, detail, selected, onPress }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={detail ? `${title}، ${detail}` : title}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: selected ? theme.blush : theme.pill,
        },
      ]}
    >
      <Icon name={icon} size={28} color="coupleText" />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        {detail ? (
          <AppText variant="caption" color="textSecondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      {selected ? <Icon name="check-circle" size={22} color="coupleText" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: Sizes.field + Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.xl + Spacing.one,
  },
  text: { flex: 1 },
});
