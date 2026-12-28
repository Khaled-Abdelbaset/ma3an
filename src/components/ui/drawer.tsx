import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Radius, Spacing } from '@/constants/theme';
import { useScreenReader } from '@/hooks/use-screen-reader';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { easing, motion, useMotion } from '@/lib/motion';

import { panelMove, panelSlides } from './drawer-motion';
import { settle, type Stop } from './sheet-drag';

type Props = {
  open: boolean;
  /** The height it opens at, and the height a swipe up takes it to. */
  low: number;
  high: number;
  /** The bottom safe area, kept under the content (0 while the keyboard is up). */
  inset: number;
  /** The space left under the screen's own content when the drawer is shut. */
  rest?: number;
  keyboardOpen: boolean;
  /** Closed by tapping the words: hold the place until the keyboard is there. */
  keyboardComing?: boolean;
  onKeyboardLate?: () => void;
  /** Dragged or asked to close. */
  onClose: () => void;
  /** It has finished sliding shut. */
  onClosed?: () => void;
  color?: string;
  children: ReactNode;
};

type DrawerContextValue = {
  /** Whether lists inside scroll: at full height, or when there is nowhere to grow. */
  scrollable: boolean;
  setAtTop: (atTop: boolean) => void;
  /** A text field inside has, or lost, the keyboard. */
  setTyping: (typing: boolean) => void;
  expand: () => void;
};

/** Outside a drawer everything just scrolls. */
const DrawerContext = createContext<DrawerContextValue>({
  scrollable: true,
  setAtTop: () => {},
  setTyping: () => {},
  expand: () => {},
});

export const useDrawer = () => useContext(DrawerContext);

/**
 * What the drawer's vertical list needs, so that the list and the drawer never move for the same
 * finger. `shown` names what the list shows: a new one starts at its top.
 */
export function useDrawerScroll(shown: string) {
  const { scrollable, setAtTop } = useDrawer();
  useEffect(() => setAtTop(true), [shown, setAtTop]);
  return {
    scrollEnabled: scrollable,
    bounces: false,
    overScrollMode: 'never' as const,
    scrollEventThrottle: 16,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) =>
      setAtTop(e.nativeEvent.contentOffset.y <= 0.5),
  };
}

const HANDLE_AREA = 20;
/** Under Android's own 8dp scroll slop, so the drawer claims the finger before the list does. */
const DRAG_SLOP = 5;
/** A keyboard that has not come by now is not coming (a hardware one). */
const KEYBOARD_WAIT_MS = 600;
/** Less room than this above the low height is not worth a second stop. */
const MIN_GROWTH = 80;

/**
 * A panel at the bottom that rests at two heights: a swipe up anywhere on it makes it taller,
 * after which its list scrolls; a swipe down from the top of the list takes it back, then shuts
 * it. It takes up real space, so what is above it is pushed up, and it keeps its content drawn
 * while it slides shut. The handle always drags.
 */
export function Drawer({
  open,
  low,
  high,
  inset,
  rest = 0,
  keyboardOpen,
  keyboardComing = false,
  onKeyboardLate,
  onClose,
  onClosed,
  color,
  children,
}: Props) {
  const theme = useTheme();
  const { policy } = useMotion();
  const screenReader = useScreenReader();
  // Sized on the UI thread: the finger and the panel move in the same frame.
  const height = useSharedValue(rest);
  const sized = useAnimatedStyle(() => ({ height: height.get() }));
  const [drawn, setDrawn] = useState(open);
  const [wasOpen, setWasOpen] = useState(open);
  const [stop, setStop] = useState<Stop>('half');
  const [atTop, setAtTop] = useState(true);
  const [typing, setTyping] = useState(false);
  /** The finger has it: nothing else may move it. */
  const dragging = useSharedValue(false);
  /** Goes up to send a drawer let go of back to where it rests. */
  const [settled, setSettled] = useState(0);
  if (open !== wasOpen) {
    setWasOpen(open);
    // Each opening starts at the low height.
    if (open) {
      setDrawn(true);
      setStop('half');
      setAtTop(true);
    } else {
      setTyping(false);
    }
  }

  const lowest = Math.min(low, high);
  const growth = high - lowest >= MIN_GROWTH ? high - lowest : null;
  const expanded = growth === null || stop === 'full';
  const current = (growth !== null && stop === 'full' ? high : lowest) + inset;
  const move = panelMove({ open, keyboardOpen, keyboardComing, typing });
  /** The keyboard was up for the words when the drawer was asked for. */
  const fromKeyboard = useRef(false);
  useEffect(() => {
    if (open && keyboardOpen && !typing) fromKeyboard.current = true;
    if (dragging.get()) return;
    if (move === 'keep') {
      // Giving way to the keyboard: a tall drawer first comes down to its low height.
      if (!open && height.get() > lowest + inset) height.set(lowest + inset);
      return;
    }
    const slide = policy.transforms && panelSlides(keyboardOpen, fromKeyboard.current);
    fromKeyboard.current = false;
    const shut = move === 'rest' && drawn;
    const done = () => {
      setDrawn(false);
      onClosed?.();
    };
    const to = move === 'panel' ? current : rest;
    const duration = slide && (move === 'panel' || drawn) ? motion.base : 0;
    if (duration === 0) {
      height.set(to);
      if (shut) done();
      return;
    }
    height.set(
      withTiming(to, { duration, easing: Easing.bezier(...easing.standard) }, (finished) => {
        if (finished && shut) scheduleOnRN(done);
      }),
    );
    return () => cancelAnimation(height);
    // `onClosed` is called, not a trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [move, open, keyboardOpen, typing, current, rest, drawn, height, settled, policy.transforms]);

  useEffect(() => {
    if (!keyboardComing || !onKeyboardLate) return;
    const timer = setTimeout(onKeyboardLate, KEYBOARD_WAIT_MS);
    return () => clearTimeout(timer);
  }, [keyboardComing, onKeyboardLate]);

  // Made once: the setters they call never change, so effects that use these do not rerun.
  const [actions] = useState(() => ({
    setAtTop,
    setTyping: (next: boolean) => {
      setTyping(next);
      // A field needs the room, with the keyboard under it.
      if (next) setStop('full');
    },
    expand: () => setStop('full'),
  }));
  const scrollable = expanded || screenReader;
  const context = useMemo(() => ({ ...actions, scrollable }), [actions, scrollable]);

  /** Where the finger has it, as dp below `high`. */
  const position = useSharedValue(0);
  const from: Stop = growth !== null && stop === 'full' ? 'full' : 'half';
  const top = growth === null ? lowest : high;
  const restOf = (at: Stop) => (growth !== null && at === 'half' ? growth : 0);

  // Both pans share these. Each is named in the pan's own object: the Worklets Babel plugin
  // cannot build a release bundle from a spread one.
  const failOffsetX: [number, number] = [-DRAG_SLOP * 3, DRAG_SLOP * 3];
  const start = restOf(from);
  const release = (at: number, velocityY: number, canceled: boolean) => {
    const next = canceled
      ? from
      : settle({
          position: at,
          velocityY,
          // With one stop it is both the top and the lowest.
          from: growth === null ? 'full' : from,
          half: growth,
          sheetHeight: top,
          held: false,
        });
    if (next === 'close') {
      onClose();
      setSettled((n) => n + 1);
    } else {
      setStop(next);
      setSettled((n) => n + 1);
    }
  };

  const onActivate = () => {
    'worklet';
    dragging.set(true);
    cancelAnimation(height);
    position.set(start);
  };
  const onUpdate = (e: { translationY: number }) => {
    'worklet';
    // The same as `dragPosition`: with the finger, never above full height.
    position.set(Math.max(0, start + e.translationY));
    height.set(Math.max(0, top - position.get()) + inset);
  };
  const onDeactivate = (e: { velocityY: number; canceled: boolean }) => {
    'worklet';
    dragging.set(false);
    scheduleOnRN(release, position.get(), e.velocityY, e.canceled);
  };

  const handlePan = usePanGesture({
    failOffsetX,
    onActivate,
    onUpdate,
    onDeactivate,
    enabled: open,
    activeOffsetY: [-DRAG_SLOP, DRAG_SLOP],
  });
  // Over a list that scrolls, only a downward pull from its top is the drawer's.
  const contentPan = usePanGesture({
    failOffsetX,
    onActivate,
    onUpdate,
    onDeactivate,
    enabled: open && !screenReader && (!expanded || atTop),
    activeOffsetY: expanded ? DRAG_SLOP : [-DRAG_SLOP, DRAG_SLOP],
    failOffsetY: expanded ? -DRAG_SLOP : undefined,
  });

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <Animated.View
        style={[styles.drawer, sized, drawn && color ? { backgroundColor: color } : null]}
      >
        {drawn ? (
          <View style={[styles.content, { minHeight: lowest + inset, paddingBottom: inset }]}>
            <GestureDetector gesture={handlePan}>
              <View
                accessible
                accessibilityRole="button"
                accessibilityLabel={t(expanded ? 'ui.drawer.collapse' : 'ui.drawer.expand')}
                accessibilityActions={[
                  { name: 'activate' },
                  { name: 'escape', label: t('ui.sheet.close') },
                ]}
                onAccessibilityAction={(e) => {
                  if (e.nativeEvent.actionName === 'escape' || growth === null) onClose();
                  else setStop(expanded ? 'half' : 'full');
                }}
                style={styles.handleArea}
              >
                <View style={[styles.handle, { backgroundColor: theme.border }]} />
              </View>
            </GestureDetector>
            <GestureDetector gesture={contentPan}>
              <View style={styles.body} collapsable={false}>
                <DrawerContext.Provider value={context}>{children}</DrawerContext.Provider>
              </View>
            </GestureDetector>
          </View>
        ) : null}
      </Animated.View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  gestureRoot: { alignSelf: 'stretch' },
  drawer: {
    overflow: 'hidden',
    borderTopStartRadius: Radius.xl + Spacing.two,
    borderTopEndRadius: Radius.xl + Spacing.two,
  },
  // Shorter than the low height while sliding shut: the bottom is cut off, as if it left.
  content: { flex: 1 },
  handleArea: { height: HANDLE_AREA, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 44, height: 5, borderRadius: Radius.pill },
  body: { flex: 1 },
});
