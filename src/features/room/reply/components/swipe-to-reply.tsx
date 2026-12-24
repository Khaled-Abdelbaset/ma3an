import { useMemo, useState, type ReactNode } from 'react';
import { Animated, I18nManager, PanResponder, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { haptic } from '@/lib/motion';

import { SWIPE_TRIGGER, crossing, isReplySwipe, swipeTravel } from '../logic';

/**
 * Drag a message sideways to reply to it: left to right as in WhatsApp, and in Arabic also right
 * to left. The same choice is in the long-press menu, so nothing depends on the gesture. It
 * follows the finger only, so there is nothing to switch off for reduced motion beyond the short
 * way back.
 */
export function SwipeToReply({
  messageId,
  onReply,
  children,
}: {
  /** Null for a message that cannot be answered (not sent yet, or unsent). */
  messageId: string | null;
  /** Must keep its identity, so a redraw of the chat does not drop a drag under way. */
  onReply: (messageId: string) => void;
  children: ReactNode;
}) {
  const [travel] = useState(() => new Animated.Value(0));
  const rtl = I18nManager.isRTL;
  // Past the point where letting go replies, the phone ticks once on the way there.
  const [threshold] = useState(crossing);
  const responder = useMemo(() => {
    const back = () => {
      threshold.crossed(false);
      Animated.timing(travel, { toValue: 0, duration: 150, useNativeDriver: true }).start();
    };
    const claims = (dx: number, dy: number) => !!messageId && isReplySwipe(dx, dy, rtl);
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => claims(g.dx, g.dy),
      // Before a bubble, photo or player under the finger can keep the touch.
      onMoveShouldSetPanResponderCapture: (_e, g) => claims(g.dx, g.dy),
      onPanResponderMove: (_e, g) => {
        const at = swipeTravel(g.dx, rtl);
        travel.setValue(at);
        if (threshold.crossed(Math.abs(at) >= SWIPE_TRIGGER)) haptic.tap();
      },
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(swipeTravel(g.dx, rtl)) >= SWIPE_TRIGGER && messageId) onReply(messageId);
        back();
      },
      onPanResponderTerminate: back,
      // The list must not take the drag back halfway.
      onPanResponderTerminationRequest: () => false,
    });
  }, [messageId, onReply, rtl, threshold, travel]);

  // The arrow waits on the side the message moves away from. `start` is the right in Arabic.
  const hint = (towards: 1 | -1) => (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.hint,
        towards > 0 === rtl ? styles.atEnd : styles.atStart,
        {
          opacity: travel.interpolate({
            inputRange: towards > 0 ? [0, SWIPE_TRIGGER] : [-SWIPE_TRIGGER, 0],
            outputRange: towards > 0 ? [0, 1] : [1, 0],
            extrapolate: 'clamp',
          }),
        },
      ]}
    >
      <Icon name="reply" size={20} color="textSecondary" />
    </Animated.View>
  );

  return (
    <View {...responder.panHandlers}>
      {hint(1)}
      {rtl ? hint(-1) : null}
      <Animated.View style={{ transform: [{ translateX: travel }] }}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  atStart: { start: Spacing.one },
  atEnd: { end: Spacing.one },
});
