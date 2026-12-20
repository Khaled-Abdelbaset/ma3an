import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Motion, Radius, Sizes, Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export type BottomSheetProps = {
  visible: boolean;
  /** Back button, a tap on the dim area, a drag down on the handle, or the handle's close action. */
  onDismiss: () => void;
  /** Spoken name of the sheet. */
  accessibilityLabel?: string;
  children: ReactNode;
  /**
   * Lifts the sheet above the on-screen keyboard (for sheets with a text field). Off by default.
   * When the system already shrank the window for the keyboard it adds nothing, so it never
   * lifts twice.
   */
  keyboardAware?: boolean;
};

const DISMISS_DRAG = 80;

/**
 * Keyboard height the sheet must make room for. On Android the window often resizes by itself;
 * then the root view gets shorter than it was and the extra padding is 0.
 */
function useKeyboardLift(active: boolean) {
  const [keyboard, setKeyboard] = useState(0);
  const [resized, setResized] = useState(false);
  const baseline = useRef(0);
  const height = useRef(0);

  useEffect(() => {
    if (!active) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboard(e.endCoordinates.height);
      // Wait one frame for the layout that follows a system resize.
      setTimeout(() => setResized(height.current < baseline.current - 40), 50);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboard(0);
      setResized(false);
    });
    return () => {
      show.remove();
      hide.remove();
      setKeyboard(0);
    };
  }, [active]);

  return {
    padding: active && !resized ? keyboard : 0,
    onLayout: (e: { nativeEvent: { layout: { height: number } } }) => {
      height.current = e.nativeEvent.layout.height;
      if (keyboard === 0) baseline.current = height.current;
    },
  };
}

/**
 * A sheet that rises from the bottom: 24dp top radius, drag handle, 16dp padding, on `surface`.
 * Used for habit details, the member sheet, the missed-days list and small pickers. Built from
 * React Native's Modal and Animated (no native module). Content scrolls if it is taller than
 * 85% of the screen. Under reduced motion it fades instead of sliding.
 */
export function BottomSheet({
  visible,
  onDismiss,
  accessibilityLabel,
  children,
  keyboardAware = false,
}: BottomSheetProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [travel] = useState(() => new Animated.Value(Dimensions.get('window').height));
  const [fade] = useState(() => new Animated.Value(0));
  if (visible && !mounted) setMounted(true);
  const lift = useKeyboardLift(keyboardAware && mounted);

  useEffect(() => {
    if (visible) {
      travel.setValue(reduced ? 0 : Dimensions.get('window').height * 0.4);
      Animated.parallel([
        Animated.timing(travel, { toValue: 0, duration: Motion.slow, useNativeDriver: true }),
        Animated.timing(fade, { toValue: 1, duration: Motion.base, useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(travel, {
          toValue: reduced ? 0 : Dimensions.get('window').height * 0.4,
          duration: Motion.base,
          useNativeDriver: true,
        }),
        Animated.timing(fade, { toValue: 0, duration: Motion.base, useNativeDriver: true }),
      ]).start(({ finished }) => finished && setMounted(false));
    }
    // `mounted` is read, not a trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced]);

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_e, g) => travel.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) => {
        if (g.dy > DISMISS_DRAG || g.vy > 1) {
          onDismiss();
        } else {
          Animated.timing(travel, {
            toValue: 0,
            duration: Motion.fast,
            useNativeDriver: true,
          }).start();
        }
      },
    }),
  );

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={[styles.root, { paddingBottom: lift.padding }]} onLayout={lift.onLayout}>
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
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, transform: [{ translateY: travel }] },
          ]}
        >
          <View {...pan.panHandlers} style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
          </View>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '85%',
    borderTopStartRadius: Radius.xl,
    borderTopEndRadius: Radius.xl,
  },
  handleArea: { height: 28, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 36, height: 4, borderRadius: 2 },
  content: {
    paddingHorizontal: Sizes.sheetPadding,
    paddingBottom: Spacing.four,
    gap: Sizes.rowGap + Spacing.two,
  },
});
