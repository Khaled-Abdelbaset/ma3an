import { Pressable, StyleSheet, View } from 'react-native';

import { MinTarget, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

type Props<T extends string> = {
  /** The label is spoken only. */
  items: readonly { id: T; icon: IconName; label: string }[];
  value: T | undefined;
  onChange: (id: T) => void;
};

/** Small icon tabs along the bottom of a panel, the chosen one marked. */
export function IconBar<T extends string>({ items, value, onChange }: Props<T>) {
  const theme = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { borderTopColor: theme.border }]}>
      {items.map(({ id, icon, label }) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: id === value }}
          accessibilityLabel={label}
          onPress={() => onChange(id)}
          style={styles.tab}
        >
          <View style={[styles.mark, id === value && { backgroundColor: theme.blush }]}>
            <Icon name={icon} size={22} color={id === value ? 'onBlush' : 'textSecondary'} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: MinTarget, alignItems: 'center', justifyContent: 'center' },
  mark: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
