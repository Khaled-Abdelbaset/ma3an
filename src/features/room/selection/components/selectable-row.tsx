import type { ReactNode, Ref } from 'react';
import { Animated, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useFadeIn } from '@/lib/motion';

function Highlight() {
  const theme = useTheme();
  const fade = useFadeIn({ duration: 120 });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.highlight,
        // A soft light of the couple's colour around the row, with no edge.
        { backgroundColor: theme.blush, boxShadow: `0 0 16px 2px ${theme.couple}66` },
        fade,
      ]}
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
  // Out to the edges of the screen: the list is padded by the same.
  highlight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: -Spacing.one,
    end: -Spacing.one,
    borderRadius: Radius.xl + Spacing.one,
    opacity: 0.55,
  },
});
