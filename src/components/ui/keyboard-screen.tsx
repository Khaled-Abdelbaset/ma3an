import { useEffect, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { revealOffset } from './keyboard';

export type KeyboardScreenProps = {
  children: ReactNode;
  /** Fixed above the scrolling content (a screen header, a banner). */
  header?: ReactNode;
  /** Sticky bar below the content; it rides above the keyboard. */
  footer?: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
};

/**
 * The one frame for every screen with inputs (R10). It
 *  - pads the screen by the keyboard's height on iOS and Android alike: the app draws edge to
 *    edge, so Android no longer resizes the window by itself and `behavior` left undefined
 *    does nothing there;
 *  - keeps taps on buttons working while the keyboard is open (`keyboardShouldPersistTaps`);
 *  - scrolls the focused field into view when the keyboard opens (no `automaticallyAdjust-
 *    KeyboardInsets`: together with the padding it would count the keyboard twice);
 *  - keeps `footer` (a sticky save bar) just above the keyboard.
 */
export function KeyboardScreen({
  children,
  header,
  footer,
  contentContainerStyle,
  style,
}: KeyboardScreenProps) {
  const theme = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const viewport = useRef(0);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      const field = TextInput.State.currentlyFocusedInput?.();
      const inner = scroll.current?.getInnerViewRef?.();
      if (!field || !inner) return;
      // Wait a frame: the padding that shrinks the scroll view lands after the event.
      requestAnimationFrame(() => {
        field.measureLayout(
          inner as never,
          (_x, y, _w, height) => {
            const next = revealOffset(y, height, offset.current, viewport.current);
            if (next !== null) scroll.current?.scrollTo({ y: next, animated: true });
          },
          () => {},
        );
      });
    });
    return () => sub.remove();
  }, []);

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.background }, style]}
      behavior="padding"
    >
      {header}
      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        onLayout={(e) => {
          viewport.current = e.nativeEvent.layout.height;
        }}
      >
        {children}
      </ScrollView>
      {footer ? <View>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
