import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { wheelIndex } from '@/lib/calendar';

import { AppText } from './text';

export const WHEEL_ROW = 52;

export type WheelProps = {
  /** The texts of the rows, already in the app's digits. */
  items: readonly string[];
  index: number;
  onChange: (index: number) => void;
  /** Spoken name of the column, e.g. "Hour". */
  label: string;
};

/** The soft band behind the middle row of one or more wheels side by side. */
export function WheelBand() {
  const theme = useTheme();
  return <View pointerEvents="none" style={[styles.band, { backgroundColor: theme.blush }]} />;
}

/**
 * One column to scroll, three rows in view, the middle one chosen. A tap on the row above or
 * below chooses it too. It reads its starting `index` once; after that the finger leads.
 */
export function Wheel({ items, index, onChange, label }: WheelProps) {
  const [start] = useState(index);
  const list = useRef<ScrollViewInstance>(null);
  const placed = useRef(false);
  const current = useRef(index);

  function choose(next: number) {
    if (next === current.current) return;
    current.current = next;
    onChange(next);
  }

  const step = (by: number) => {
    const next = wheelIndex((current.current + by) * WHEEL_ROW, WHEEL_ROW, items.length);
    list.current?.scrollTo({ y: next * WHEEL_ROW, animated: true });
    choose(next);
  };

  return (
    <View
      style={styles.column}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <ScrollView
        ref={list}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ROW}
        decelerationRate="fast"
        overScrollMode="never"
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        // Android ignores a scroll before the rows are measured, so place it once they are.
        onContentSizeChange={() => {
          if (placed.current) return;
          placed.current = true;
          list.current?.scrollTo({ y: start * WHEEL_ROW, animated: false });
        }}
        onScroll={(e) => {
          if (placed.current) {
            choose(wheelIndex(e.nativeEvent.contentOffset.y, WHEEL_ROW, items.length));
          }
        }}
      >
        {items.map((item, i) => (
          <Pressable
            key={item}
            style={styles.row}
            onPress={() => step(i - current.current)}
            accessible={false}
          >
            <AppText
              variant={i === index ? 'title' : 'body'}
              color={i === index ? 'onBlush' : 'textSecondary'}
              numberOfLines={1}
            >
              {item}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, height: WHEEL_ROW * 3 },
  content: { paddingVertical: WHEEL_ROW },
  row: { height: WHEEL_ROW, alignItems: 'center', justifyContent: 'center' },
  band: {
    position: 'absolute',
    top: WHEEL_ROW,
    height: WHEEL_ROW,
    start: Spacing.one,
    end: Spacing.one,
    borderRadius: Radius.lg,
  },
});
