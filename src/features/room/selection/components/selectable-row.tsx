import type { ReactNode, Ref } from 'react';
import { Animated, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useFadeIn } from '@/lib/motion';

function Highlight() {
  const theme = useTheme();
  const fade = useFadeIn({ duration: 120 });
  return (
    <Animated.View
      pointerEvents="none"
      // The strength is in the colour: the fade takes the view's opacity up to 1.
      style={[styles.highlight, { backgroundColor: `${theme.couple}24` }, fade]}
    />
  );
}

/**
 * A message's row in the chat. The selected one is marked. While anything is selected a tap on a
 * row moves the selection (or ends it, on the selected one) instead of playing or opening; a
 * screen reader still reaches the message underneath.
 */
export function SelectableRow({
  messageId,
  selectedId,
  flashed,
  rowRef,
  onSelect,
  onClear,
  children,
}: {
  /** Null for a message that cannot be selected (not sent yet). */
  messageId: string | null;
  selectedId: string | null;
  /** Marked for a moment: the message a tapped quote led to (MA3-322). */
  flashed: boolean;
  rowRef: Ref<ViewInstance>;
  onSelect: (messageId: string) => void;
  onClear: () => void;
  children: ReactNode;
}) {
  const selected = messageId !== null && messageId === selectedId;
  return (
    <View ref={selected ? rowRef : undefined} collapsable={false}>
      {selected || flashed ? <Highlight /> : null}
      {children}
      {selectedId !== null && messageId !== null ? (
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          style={StyleSheet.absoluteFill}
          onPress={() => (selected ? onClear() : onSelect(messageId))}
          onLongPress={() => onSelect(messageId)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // A flat wash out to the edges of the screen: the list is padded by the same.
  highlight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: -Spacing.three,
    end: -Spacing.three,
  },
});
