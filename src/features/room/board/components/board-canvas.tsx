import { memo, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';

import {
  addPoint,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  fitBoard,
  PEN_WIDTH,
  strokesHit,
  toBoard,
  toPath,
  type Stroke,
} from '../logic';
import { PAPER, PAPER_TEXT, PEN_COLORS } from '../palette';

export type Tool = 'pen' | 'eraser';

type Gesture = {
  /** Where the finger went down, on the board and on the screen. */
  x: number;
  y: number;
  pageX: number;
  pageY: number;
  points: number[];
  at: { x: number; y: number };
  erased: Set<string>;
};

const Line = memo(function Line({ points, color }: { points: number[]; color: number }) {
  return (
    <Path
      d={toPath(points)}
      stroke={PEN_COLORS[color] ?? PEN_COLORS[0]}
      strokeWidth={PEN_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
});

/**
 * The drawing surface. One finger draws a stroke (saved when it lifts) or erases every stroke it
 * passes over. It is a picture: never mirrored in right-to-left.
 */
export function BoardCanvas({
  strokes,
  tool,
  color,
  disabled,
  hint,
  label,
  onDraw,
  onErase,
}: {
  strokes: Stroke[];
  tool: Tool;
  color: number;
  disabled: boolean;
  /** Shown on an empty board. */
  hint: string;
  label: string;
  onDraw: (color: number, points: number[]) => void;
  onErase: (ids: string[]) => void;
}) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [live, setLive] = useState<number[] | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const size = fitBoard(area.width, area.height);

  function rub(g: Gesture, to: { x: number; y: number }) {
    const ids = strokesHit(strokes, g.at, to).filter((id) => !g.erased.has(id));
    for (const id of ids) g.erased.add(id);
    if (ids.length > 0) onErase(ids);
  }

  function start(event: GestureResponderEvent) {
    const { locationX, locationY, pageX, pageY } = event.nativeEvent;
    const at = toBoard(locationX, locationY, size);
    const g: Gesture = {
      x: locationX,
      y: locationY,
      pageX,
      pageY,
      points: [at.x, at.y],
      at,
      erased: new Set(),
    };
    gesture.current = g;
    if (tool === 'pen') setLive(g.points);
    else rub(g, at);
  }

  function move(event: GestureResponderEvent) {
    const g = gesture.current;
    if (!g) return;
    const { pageX, pageY } = event.nativeEvent;
    const to = toBoard(g.x + pageX - g.pageX, g.y + pageY - g.pageY, size);
    if (tool === 'pen') {
      const points = addPoint(g.points, to.x, to.y);
      if (points !== g.points) {
        g.points = points;
        setLive(points);
      }
    } else {
      rub(g, to);
    }
    g.at = to;
  }

  function end() {
    const g = gesture.current;
    gesture.current = null;
    setLive(null);
    if (g && tool === 'pen') onDraw(color, g.points);
  }

  return (
    <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      <View
        accessible
        accessibilityLabel={label}
        onStartShouldSetResponder={() => !disabled && size.width > 0}
        onResponderTerminationRequest={() => false}
        onResponderGrant={start}
        onResponderMove={move}
        onResponderRelease={end}
        onResponderTerminate={end}
        style={[styles.paper, size]}
      >
        {/* Touches must land on the paper itself, so their position is measured from it. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}>
            {strokes.map((s) => (
              <Line key={s.id} points={s.points} color={s.color} />
            ))}
            {live ? <Line points={live} color={color} /> : null}
          </Svg>
          {strokes.length === 0 && !live ? (
            <View style={styles.hint}>
              <AppText variant="body" style={styles.hintText}>
                {hint}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  paper: { backgroundColor: PAPER, borderRadius: Radius.lg, overflow: 'hidden' },
  hint: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  hintText: { color: PAPER_TEXT, textAlign: 'center' },
});
