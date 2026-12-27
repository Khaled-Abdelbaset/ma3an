import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useNativeGesture,
  usePanGesture,
} from 'react-native-gesture-handler';

import { Motion, Radius, Sizes, Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { NO_DRAG, closesOnRelease, dragOffset, trackDrag } from './sheet-drag';

export type BottomSheetProps = {
  visible: boolean;
  /** Back button, a tap on the dim area, a swipe down, or the handle's close action. */
  onDismiss: () => void;
  /** Spoken name of the sheet. */
  accessibilityLabel?: string;
  children: ReactNode;
  /** Kept for callers that pass it: the sheet always lifts above the keyboard now. */
  keyboardAware?: boolean;
  /**
   * Something here would be lost by closing (a recording, a save on its way): a swipe springs
   * back. Back and a tap outside are deliberate and still close.
   */
  keepOnSwipe?: boolean;
  /** The content takes drags of its own (wheels, a swiped month): only the handle pulls down. */
  dragFromHandle?: boolean;
  /** The content has its own list: the sheet does not scroll, and only the handle pulls down. */
  fixed?: boolean;
};

const HANDLE_AREA = 28;
/** Finger travel before the drag counts, so a tap with a shaky finger stays a tap. */
const DRAG_SLOP = 8;

/**
 * A sheet that rises from the bottom: soft round top, grab handle, 16dp padding, on `surface`.
 * Used for habit details, the member sheet, the missed-days list and small pickers. Content
 * scrolls if it is taller than 85% of the screen. It lifts above the keyboard, so a field inside
 * stays visible. It can be swiped down from anywhere once the content is at its top. Under
 * reduced motion it fades instead of sliding (it still follows a finger).
 *
 * The drag uses react-native-gesture-handler rather than PanResponder: on Android the native
 * ScrollView takes a vertical drag away from JavaScript, so the two have to be told on the
 * native side to run together. A Modal is its own window and needs its own gesture root.
 */
export function BottomSheet({
  visible,
  onDismiss,
  accessibilityLabel,
  children,
  keepOnSwipe = false,
  dragFromHandle = false,
  fixed = false,
}: BottomSheetProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [travel] = useState(() => new Animated.Value(Dimensions.get('window').height));
  const [fade] = useState(() => new Animated.Value(0));
  if (visible && !mounted) setMounted(true);

  const scrollOffset = useRef(0);
  const sheetHeight = useRef(0);
  const drag = useRef(NO_DRAG);
  const fromHandle = useRef(false);
  /** Closed by a swipe: carry on downwards from where the finger left it. */
  const swiped = useRef(false);

  useEffect(() => {
    if (visible) {
      swiped.current = false;
      scrollOffset.current = 0;
      travel.setValue(reduced ? 0 : Dimensions.get('window').height * 0.4);
      Animated.parallel([
        Animated.timing(travel, { toValue: 0, duration: Motion.slow, useNativeDriver: true }),
        Animated.timing(fade, { toValue: 1, duration: Motion.base, useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      const fadeOut = Animated.timing(fade, {
        toValue: 0,
        duration: Motion.base,
        useNativeDriver: true,
      });
      const slide = Animated.timing(travel, {
        toValue: Dimensions.get('window').height * (swiped.current ? 1 : 0.4),
        duration: Motion.base,
        useNativeDriver: true,
      });
      // Reduced motion leaves the sheet where it is and only fades it.
      Animated.parallel(reduced ? [fadeOut] : [slide, fadeOut]).start(
        ({ finished }) => finished && setMounted(false),
      );
    }
    // `mounted` is read, not a trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced]);

  function release(velocityY: number, canceled: boolean) {
    const { distance } = drag.current;
    drag.current = NO_DRAG;
    if (distance <= 0) return;
    const close =
      !canceled &&
      closesOnRelease({
        distance,
        velocityY,
        sheetHeight: sheetHeight.current,
        held: keepOnSwipe,
      });
    if (close) {
      swiped.current = true;
      onDismiss();
    } else if (reduced) {
      travel.setValue(0);
    } else {
      Animated.spring(travel, { toValue: 0, bounciness: 4, useNativeDriver: true }).start();
    }
  }

  const scrolling = useNativeGesture({});
  const pan = usePanGesture({
    enabled: visible,
    hitSlop: dragFromHandle || fixed ? { top: 0, height: HANDLE_AREA } : undefined,
    // The callbacks drive an Animated value and call React state, so they stay on the JS thread.
    runOnJS: true,
    disableReanimated: true,
    simultaneousWith: scrolling,
    // Downwards only; an upward or sideways start belongs to the content.
    activeOffsetY: DRAG_SLOP,
    failOffsetY: -DRAG_SLOP,
    failOffsetX: [-DRAG_SLOP * 2, DRAG_SLOP * 2],
    onBegin: (e) => {
      drag.current = NO_DRAG;
      fromHandle.current = e.y <= HANDLE_AREA;
    },
    onUpdate: (e) => {
      const before = drag.current.distance;
      drag.current = trackDrag(
        drag.current,
        e.translationY,
        scrollOffset.current,
        fromHandle.current,
      );
      const { distance } = drag.current;
      if (distance > 0 || before > 0) travel.setValue(dragOffset(distance, keepOnSwipe));
    },
    onDeactivate: (e) => release(e.velocityY, e.canceled),
  });

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <GestureHandlerRootView style={styles.flex}>
        <KeyboardAvoidingView style={styles.root} behavior="padding">
          <Animated.View
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay, opacity: fade }]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel={t('ui.sheet.close')}
            />
          </Animated.View>
          <GestureDetector gesture={pan}>
            <Animated.View
              accessibilityViewIsModal
              accessibilityLabel={accessibilityLabel}
              onAccessibilityEscape={onDismiss}
              onLayout={(e) => {
                sheetHeight.current = e.nativeEvent.layout.height;
              }}
              style={[
                styles.sheet,
                { backgroundColor: theme.surface, transform: [{ translateY: travel }] },
              ]}
            >
              <View
                accessible
                accessibilityRole="button"
                accessibilityLabel={t('ui.sheet.close')}
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={onDismiss}
                style={styles.handleArea}
              >
                <View style={[styles.handle, { backgroundColor: theme.border }]} />
              </View>
              {fixed ? (
                <View style={styles.content}>{children}</View>
              ) : (
                <GestureDetector gesture={scrolling}>
                  <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    bounces={false}
                    overScrollMode="never"
                    scrollEventThrottle={16}
                    onScroll={(e) => {
                      scrollOffset.current = e.nativeEvent.contentOffset.y;
                    }}
                  >
                    {children}
                  </ScrollView>
                </GestureDetector>
              )}
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '85%',
    borderTopStartRadius: Radius.xl + Spacing.two,
    borderTopEndRadius: Radius.xl + Spacing.two,
  },
  handleArea: { height: HANDLE_AREA, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 44, height: 5, borderRadius: Radius.pill },
  content: {
    paddingHorizontal: Sizes.sheetPadding,
    paddingBottom: Spacing.four,
    gap: Sizes.rowGap + Spacing.two,
  },
});
