import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { AppText } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import {
  dragHeight,
  nextOnTap,
  settleSnap,
  type SnapPoints,
  sheetOwnsDrag,
  snapPoints,
  type SnapName,
} from '../sheet-snap';

const HANDLE_AREA = 44;

/** What the drag callbacks need to read at the moment of a gesture (they are created once). */
class DragState {
  snap: SnapName = 'mid';
  points: SnapPoints;
  reduced = false;
  offset = 0;
  from = 0;
  translateY = 0;
  constructor(points: SnapPoints) {
    this.points = points;
    this.translateY = points.full - points.mid;
  }
  set(patch: Partial<DragState>) {
    Object.assign(this, patch);
  }
}

/**
 * The draggable sheet of the space screen (#35). It sits over the full-screen background and
 * stops at three heights: tucked away (about 10%, only the handle shows, so the whole background
 * is visible), middle (about two thirds, the top area stays visible) and full. Drag the handle
 * or the sheet, fling it, or tap the handle.
 *
 * Built from Animated and PanResponder, so it needs no gesture root and no native module.
 * The list inside scrolls only at the full stop; below it a vertical drag moves the sheet. At
 * full, a downward drag from the very top of the list moves the sheet instead. So there is one
 * scroll and never a fight. Under reduced motion it jumps between stops instead of sliding.
 */
export function SpaceSheet({
  topBarBottom,
  topHeight,
  bottomInset,
  children,
}: {
  /** Bottom edge of the back / menu bar, in dp from the top of the screen (the full stop). */
  topBarBottom: number;
  /** Measured height of the top area, so the middle stop never covers it. */
  topHeight: number;
  bottomInset: number;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const { height: screenHeight } = useWindowDimensions();
  const points = snapPoints(screenHeight, topBarBottom, topHeight);

  const [snap, setSnap] = useState<SnapName>('mid');
  // translateY = full - visible height; 0 at the full stop.
  const [translate] = useState(() => new Animated.Value(points.full - points.mid));

  // Mutable state read by the PanResponder callbacks (created once), kept current by the effect.
  const [live] = useState(() => new DragState(points));
  useEffect(() => {
    live.set({ snap, points, reduced });
  });
  useEffect(() => {
    const id = translate.addListener(({ value }) => {
      live.set({ translateY: value });
    });
    return () => translate.removeListener(id);
  }, [translate, live]);

  function goTo(name: SnapName, animate = true) {
    const target = live.points.full - live.points[name];
    setSnap(name);
    live.set({ snap: name });
    if (!animate || live.reduced) {
      translate.setValue(target);
      return;
    }
    Animated.timing(translate, {
      toValue: target,
      duration: Motion.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }

  // The screen turned or the top area was measured: stay on the same stop at its new height.
  useEffect(() => {
    translate.stopAnimation();
    translate.setValue(points.full - points[snap]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points.full, points.mid, points.collapsed]);

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        Math.abs(g.dy) > 6 &&
        Math.abs(g.dy) > Math.abs(g.dx) * 1.2 &&
        sheetOwnsDrag(live.snap, g.dy, live.offset),
      onPanResponderGrant: () => {
        translate.stopAnimation();
        live.set({ from: live.points.full - live.translateY });
      },
      onPanResponderMove: (_e, g) => {
        const p = live.points;
        translate.setValue(p.full - dragHeight(live.from, g.dy, p));
      },
      onPanResponderRelease: (_e, g) => {
        const p = live.points;
        goTo(settleSnap(p.full - live.translateY, g.vy, p, live.snap));
      },
      onPanResponderTerminate: () => {
        const p = live.points;
        goTo(settleSnap(p.full - live.translateY, 0, p, live.snap));
      },
    }),
  );

  const collapsed = snap === 'collapsed';
  // The habits fade out as the sheet tucks away; the hint fades in.
  const mid = points.full - points.mid;
  const low = points.full - points.collapsed;
  const listOpacity = translate.interpolate({
    inputRange: [mid, low],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const hintOpacity = translate.interpolate({
    inputRange: [mid, low],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    live.set({ offset: e.nativeEvent.contentOffset.y });
  }

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        styles.sheet,
        {
          height: points.full,
          backgroundColor: `${theme.surface}EB`,
          transform: [{ translateY: translate }],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={collapsed ? t('spaceSheet.open') : t('spaceSheet.close')}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const order: SnapName[] = ['collapsed', 'mid', 'full'];
          const i = order.indexOf(live.snap);
          const next = e.nativeEvent.actionName === 'increment' ? i + 1 : i - 1;
          goTo(order[Math.min(2, Math.max(0, next))]);
        }}
        onPress={() => goTo(nextOnTap(live.snap))}
        style={styles.handleArea}
      >
        <View style={[styles.handle, { backgroundColor: theme.border }]} />
        <Animated.View style={{ opacity: hintOpacity }} pointerEvents="none">
          <AppText variant="caption" color="textSecondary">
            {t('spaceSheet.collapsedHint')}
          </AppText>
        </Animated.View>
      </Pressable>
      <Animated.View
        style={[styles.list, { opacity: listOpacity }]}
        pointerEvents={collapsed ? 'none' : 'auto'}
      >
        <ScrollView
          scrollEnabled={snap === 'full'}
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          contentContainerStyle={[styles.content, { paddingBottom: bottomInset + Spacing.five }]}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    borderTopStartRadius: Radius.xl,
    borderTopEndRadius: Radius.xl,
    overflow: 'hidden',
  },
  handleArea: { height: HANDLE_AREA, alignItems: 'center', justifyContent: 'center', gap: 2 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  list: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: 16 },
});
