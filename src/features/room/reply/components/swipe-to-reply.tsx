import { useMemo, useState, type ReactNode } from 'react';
import { Animated, I18nManager, PanResponder, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';

import { SWIPE_TRIGGER, isReplySwipe, swipeTravel } from '../logic';

/**
 * Drag a message towards the end of the line to reply to it. The same choice is in the long-press
 * menu, so nothing depends on the gesture. It follows the finger only, so there is nothing to
 * switch off for reduced motion beyond the short way back.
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
  const responder = useMemo(() => {
    const back = () =>
      Animated.timing(travel, { toValue: 0, duration: 150, useNativeDriver: true }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => !!messageId && isReplySwipe(g.dx, g.dy, rtl),
      onPanResponderMove: (_e, g) => travel.setValue(swipeTravel(g.dx, rtl)),
      onPanResponderRelease: (_e, g) => {
        if (swipeTravel(g.dx, rtl) >= SWIPE_TRIGGER && messageId) onReply(messageId);
        back();
      },
      onPanResponderTerminate: back,
      // The list must not take the drag back halfway.
      onPanResponderTerminationRequest: () => false,
    });
  }, [messageId, onReply, rtl, travel]);

  return (
    <View {...responder.panHandlers}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.hint,
          {
            opacity: travel.interpolate({
              inputRange: [0, SWIPE_TRIGGER],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <Icon name="reply" size={20} color="textSecondary" />
      </Animated.View>
      <Animated.View
        style={{ transform: [{ translateX: rtl ? Animated.multiply(travel, -1) : travel }] }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { position: 'absolute', start: Spacing.one, top: 0, bottom: 0, justifyContent: 'center' },
});
