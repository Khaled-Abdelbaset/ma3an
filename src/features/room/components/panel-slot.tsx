import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { easingFor, motion, useMotion } from '@/lib/motion';

import { panelMove, panelSlides } from '../panel-motion';

/** A keyboard that has not come by now is not coming (a hardware one). */
const KEYBOARD_WAIT_MS = 600;

/**
 * The space under the message bar: it slides open for the panel and shut again, and trades places
 * with the keyboard. It keeps the panel drawn while it slides shut.
 */
export function PanelSlot({
  open,
  keyboardOpen,
  keyboardComing,
  onKeyboardLate,
  inset,
  children,
}: {
  open: boolean;
  keyboardOpen: boolean;
  keyboardComing: boolean;
  onKeyboardLate: () => void;
  /** The bottom safe area, kept free when neither panel nor keyboard is there. */
  inset: number;
  children: ReactNode;
}) {
  const { policy } = useMotion();
  const rest = keyboardOpen ? 0 : inset;
  const [height] = useState(() => new Animated.Value(rest));
  const [full, setFull] = useState(0);
  const [drawn, setDrawn] = useState(open);
  /** The panel was asked for while the keyboard was still up. */
  const fromKeyboard = useRef(false);
  if (open && !drawn) setDrawn(true);
  const move = panelMove({ open, keyboardOpen, keyboardComing });

  useEffect(() => {
    if (open && keyboardOpen) fromKeyboard.current = true;
    if (move === 'keep' || (move === 'panel' && full === 0)) return;
    const slide = policy.transforms && panelSlides(keyboardOpen, fromKeyboard.current);
    fromKeyboard.current = false;
    const animation = Animated.timing(height, {
      toValue: move === 'panel' ? full : rest,
      duration: slide && (move === 'panel' || drawn) ? motion.base : 0,
      easing: easingFor('standard'),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished && move === 'rest') setDrawn(false);
    });
    return () => animation.stop();
  }, [move, open, keyboardOpen, full, rest, drawn, height, policy.transforms]);

  useEffect(() => {
    if (!keyboardComing) return;
    const timer = setTimeout(onKeyboardLate, KEYBOARD_WAIT_MS);
    return () => clearTimeout(timer);
  }, [keyboardComing, onKeyboardLate]);

  return (
    <Animated.View style={[styles.slot, { height }]}>
      {drawn ? (
        <View style={styles.content} onLayout={(e) => setFull(e.nativeEvent.layout.height)}>
          {children}
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { overflow: 'hidden' },
  // Out of the slot's flow, so its height is measured while the slot is still small.
  content: { position: 'absolute', top: 0, left: 0, right: 0 },
});
