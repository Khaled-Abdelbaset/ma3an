import { memo, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { Spacing } from '@/constants/theme';

import {
  addPoint,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  brushPath,
  fitBoard,
  GLOW_SPREAD,
  toBoard,
  toPath,
  touchesInk,
  widthOf,
  type Stroke,
  type StrokeTool,
} from '../logic';
import type { Drawing } from '../outbox';
import { BOARD, inkColor } from '../palette';

export type Drawn = Drawing;
export type Brush = Omit<Drawn, 'points'>;

type Gesture = {
  /** Where the finger went down, on the board and on the screen. */
  x: number;
  y: number;
  pageX: number;
  pageY: number;
  drawn: Drawn;
};

function Shape({ tool, size, ink, points }: Ink) {
  const width = widthOf(tool, size);
  if (tool === 'brush') return <Path d={brushPath(points, width)} fill={ink} />;
  const d = toPath(points);
  const line = { d, fill: 'none', strokeLinejoin: 'round' as const };
  if (tool === 'marker') {
    return (
      <Path
        {...line}
        stroke={ink}
        strokeWidth={width}
        strokeLinecap="square"
        strokeOpacity={0.45}
      />
    );
  }
  const round = { ...line, strokeLinecap: 'round' as const };
  if (tool === 'glow') {
    return (
      <>
        <Path {...round} stroke={ink} strokeWidth={width * GLOW_SPREAD} strokeOpacity={0.14} />
        <Path {...round} stroke={ink} strokeWidth={width * 2.2} strokeOpacity={0.32} />
        <Path {...round} stroke={ink} strokeWidth={width} />
        <Path {...round} stroke="#FFFFFF" strokeWidth={width * 0.45} strokeOpacity={0.85} />
      </>
    );
  }
  // The pen, and the eraser: it paints the board's colour over what is under it.
  return <Path {...round} stroke={ink} strokeWidth={width} />;
}

type Ink = { tool: StrokeTool; size: number | null; ink: string; points: number[] };

const inkOf = (stroke: Brush) => (stroke.tool === 'eraser' ? BOARD.background : inkColor(stroke));

const Line = memo(function Line({ stroke }: { stroke: Stroke }) {
  return <Shape tool={stroke.tool} size={stroke.size} ink={inkOf(stroke)} points={stroke.points} />;
});

function Layer({ children }: { children: React.ReactNode }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}>
        {children}
      </Svg>
    </View>
  );
}

/** The finished strokes, drawn again only when they change, not while a finger is moving. */
const Finished = memo(function Finished({ strokes }: { strokes: Stroke[] }) {
  return (
    <Layer>
      {strokes.map((s) => (
        <Line key={s.id} stroke={s} />
      ))}
    </Layer>
  );
});

/**
 * The drawing surface. One finger draws a stroke, or rubs out what it passes over; either is
 * saved when the finger lifts. It is a picture: never mirrored in right-to-left.
 */
export function BoardCanvas({
  strokes,
  brush,
  disabled,
  hint,
  label,
  onStart,
  onDraw,
}: {
  strokes: Stroke[];
  brush: Brush;
  disabled: boolean;
  /** Shown on an empty board. */
  hint: string;
  label: string;
  onStart: () => void;
  onDraw: (drawn: Drawn) => void;
}) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [live, setLive] = useState<Drawn | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const size = fitBoard(area.width, area.height);

  function start(event: GestureResponderEvent) {
    const { locationX, locationY, pageX, pageY } = event.nativeEvent;
    const at = toBoard(locationX, locationY, size);
    const drawn = { ...brush, points: [at.x, at.y] };
    gesture.current = { x: locationX, y: locationY, pageX, pageY, drawn };
    setLive(drawn);
    onStart();
  }

  function move(event: GestureResponderEvent) {
    const g = gesture.current;
    if (!g) return;
    const { pageX, pageY } = event.nativeEvent;
    const to = toBoard(g.x + pageX - g.pageX, g.y + pageY - g.pageY, size);
    const points = addPoint(g.drawn.points, to.x, to.y);
    if (points !== g.drawn.points) {
      g.drawn = { ...g.drawn, points };
      setLive(g.drawn);
    }
  }

  function end() {
    const drawn = gesture.current?.drawn;
    gesture.current = null;
    setLive(null);
    if (!drawn) return;
    // An eraser that touched nothing is not an action: nothing to save or undo.
    if (drawn.tool === 'eraser') {
      if (!touchesInk(strokes, drawn.points, widthOf('eraser', drawn.size))) return;
    }
    onDraw(drawn);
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
        style={[styles.board, size]}
      >
        {/* Touches must land on the board itself, so their position is measured from it. */}
        <Finished strokes={strokes} />
        {live ? (
          <Layer>
            <Shape tool={live.tool} size={live.size} ink={inkOf(live)} points={live.points} />
          </Layer>
        ) : null}
        {strokes.length === 0 && !live ? (
          <View pointerEvents="none" style={styles.hint}>
            <AppText variant="body" style={styles.hintText}>
              {hint}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // See-through: the night sky behind it is not part of the drawing.
  board: { overflow: 'hidden' },
  hint: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  hintText: { color: BOARD.muted, textAlign: 'center', opacity: 0.6 },
});
