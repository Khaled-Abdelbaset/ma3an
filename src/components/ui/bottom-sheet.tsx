import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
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
  usePanGesture,
} from 'react-native-gesture-handler';

import { Motion, Radius, Sizes, Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { dragPosition, halfOffset, settle, type Stop } from './sheet-drag';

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
/**
 * Finger travel before the drag counts, so a tap with a shaky finger stays a tap. It has to stay
 * under Android's own 8dp scroll slop: the pan must claim the finger before the list does.
 */
const DRAG_SLOP = 5;

/**
 * A sheet that rises from the bottom: soft round top, grab handle, 16dp padding, on `surface`.
 * Used for habit details, the member sheet, the missed-days list and small pickers. Content
 * scrolls if it is taller than 85% of the screen. It lifts above the keyboard, so a field inside
 * stays visible. It can be swiped down from anywhere once the content is at its top. A tall sheet
 * also rests half way (not a `fixed` one): there the list holds still and a drag up opens it
 * again. Under reduced motion it fades instead of sliding (it still follows a finger).
 *
 * The drag uses react-native-gesture-handler rather than PanResponder: on Android the native
 * ScrollView takes a vertical drag away from JavaScript. A Modal is its own window and needs its
 * own gesture root.
 *
 * The list and the sheet never move for the same finger. The list reads touches relative to
 * itself, so if it scrolled while the sheet moved under the finger, each would undo the other and
 * the sheet would shake. So the pan over the content is only on while the list is at its top (or
 * held still at half), and it cancels the list's touch when it starts.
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
  const [stop, setStop] = useState<Stop>('full');
  const [atTop, setAtTop] = useState(true);
  if (visible && !mounted) {
    // A new opening starts fully open, with its list at the top.
    setMounted(true);
    setStop('full');
    setAtTop(true);
  }

  const sheetHeight = useRef(0);
  const position = useRef(0);
  /** Closed by a swipe: carry on downwards from where the finger left it. */
  const swiped = useRef(false);

  /** The half stop, if this sheet has one now. With the keyboard up it would hide the field. */
  function half() {
    if (keepOnSwipe || fixed || Keyboard.isVisible()) return null;
    return halfOffset(sheetHeight.current, Dimensions.get('window').height);
  }
  const offsetOf = (at: Stop) => (at === 'half' ? (half() ?? 0) : 0);

  function goTo(next: Stop) {
    setStop(next);
    const toValue = offsetOf(next);
    if (reduced) travel.setValue(toValue);
    else Animated.spring(travel, { toValue, bounciness: 0, useNativeDriver: true }).start();
  }

  useEffect(() => {
    if (visible) {
      swiped.current = false;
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
      const height = Dimensions.get('window').height;
      const slide = Animated.timing(travel, {
        toValue: swiped.current ? height : offsetOf(stop) + height * 0.4,
        duration: Motion.base,
        useNativeDriver: true,
      });
      // Reduced motion leaves the sheet where it is and only fades it.
      Animated.parallel(reduced ? [fadeOut] : [slide, fadeOut]).start(
        ({ finished }) => finished && setMounted(false),
      );
    }
    // `mounted` and `stop` are read, not triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced]);

  // A field focused in a half-open sheet has to come back into view.
  useEffect(() => {
    if (stop !== 'half') return;
    const shown = Keyboard.addListener('keyboardDidShow', () => goTo('full'));
    return () => shown.remove();
    // `goTo` changes only with `stop` and `reduced`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop, reduced]);

  // Both pans share these. Each is named in the pan's own object: the Worklets Babel plugin
  // cannot build a release bundle from a spread one.
  const failOffsetX: [number, number] = [-DRAG_SLOP * 3, DRAG_SLOP * 3];
  const onActivate = () => {
    position.current = offsetOf(stop);
  };
  const onUpdate = (e: { translationY: number }) => {
    position.current = dragPosition(offsetOf(stop), e.translationY, keepOnSwipe);
    travel.setValue(position.current);
  };
  const onDeactivate = (e: { velocityY: number; canceled: boolean }) => {
    const next = e.canceled
      ? stop
      : settle({
          position: position.current,
          velocityY: e.velocityY,
          from: stop,
          half: half(),
          sheetHeight: sheetHeight.current,
          held: keepOnSwipe,
        });
    if (next === 'close') {
      swiped.current = true;
      onDismiss();
    } else {
      goTo(next);
    }
  };

  // The handle has no list under it, so it drags both ways at any scroll position.
  const handlePan = usePanGesture({
    // The callbacks drive an Animated value and call React state, so they stay on the JS thread.
    runOnJS: true,
    disableReanimated: true,
    failOffsetX,
    onActivate,
    onUpdate,
    onDeactivate,
    enabled: visible,
    activeOffsetY: [-DRAG_SLOP, DRAG_SLOP],
  });
  // Over the content at full height, only a downward pull from the top is the sheet's.
  const contentPan = usePanGesture({
    // The callbacks drive an Animated value and call React state, so they stay on the JS thread.
    runOnJS: true,
    disableReanimated: true,
    failOffsetX,
    onActivate,
    onUpdate,
    onDeactivate,
    enabled: visible && !dragFromHandle && !fixed && (stop === 'half' || atTop),
    activeOffsetY: stop === 'half' ? [-DRAG_SLOP, DRAG_SLOP] : DRAG_SLOP,
    failOffsetY: stop === 'half' ? undefined : -DRAG_SLOP,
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
          <Animated.View
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel}
            onAccessibilityEscape={onDismiss}
            onLayout={(e) => {
              sheetHeight.current = e.nativeEvent.layout.height;
              // The content changed height under a half-open sheet.
              if (stop === 'half') goTo(half() === null ? 'full' : 'half');
            }}
            style={[
              styles.sheet,
              { backgroundColor: theme.surface, transform: [{ translateY: travel }] },
            ]}
          >
            <GestureDetector gesture={handlePan}>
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
            </GestureDetector>
            {fixed ? (
              <View style={styles.content}>{children}</View>
            ) : (
              <GestureDetector gesture={contentPan}>
                <ScrollView
                  contentContainerStyle={styles.content}
                  keyboardShouldPersistTaps="handled"
                  bounces={false}
                  overScrollMode="never"
                  scrollEnabled={stop === 'full'}
                  scrollEventThrottle={16}
                  onScroll={(e) => setAtTop(e.nativeEvent.contentOffset.y <= 0.5)}
                >
                  {children}
                </ScrollView>
              </GestureDetector>
            )}
          </Animated.View>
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
