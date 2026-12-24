import { memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { useReducedMotion } from '@/hooks/use-reduced-motion';

import { takePlaySlot } from '../stickers/play-slots';
import { itemLayer, sceneLayers, type Layer } from '../stickers/status-art';
import type { Motion, StatusSticker } from '../stickers/status-catalog';

/** One round of the movement, and how many rounds before the sticker rests. */
const ROUND_MS = 1300;
const ROUNDS = 3;
/** The white edge around everything, in the drawing's own units. */
const EDGE = 7;

function Drawing({ layers, size }: { layers: Layer[]; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      {/* All the white edges first, so they join into one outline behind the colours. */}
      {layers.map((layer, i) => (
        <G key={`edge${i}`} transform={layer.transform}>
          {layer.shapes.map((shape, j) => (
            <Path
              key={j}
              d={shape.d}
              fill={shape.fill ? '#FFFFFF' : 'none'}
              stroke="#FFFFFF"
              strokeWidth={(shape.width ?? 0) + EDGE / layer.scale}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </G>
      ))}
      {layers.map((layer, i) => (
        <G key={i} transform={layer.transform}>
          {layer.shapes.map((shape, j) => (
            <Path
              key={j}
              d={shape.d}
              fill={shape.fill ?? 'none'}
              stroke={shape.stroke}
              strokeWidth={shape.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </G>
      ))}
    </Svg>
  );
}

/** Each movement starts and ends where the sticker stands still. */
function movement(motion: Motion, t: Animated.Value, size: number) {
  const unit = size / 120;
  const swing = <T extends string | number>(a: T, rest: T, b: T) =>
    t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [rest, a, rest, b, rest] });
  switch (motion) {
    case 'bob':
      return [{ translateY: swing(-6 * unit, 0, -2 * unit) }];
    case 'sway':
      return [{ rotate: swing('5deg', '0deg', '-5deg') }];
    case 'beat':
      return [{ scale: swing(1.08, 1, 1.05) }];
    case 'jiggle':
      return [
        {
          translateX: t.interpolate({
            inputRange: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 1],
            outputRange: [0, -3 * unit, 3 * unit, -2 * unit, 2 * unit, 0, 0],
          }),
        },
      ];
    case 'breathe':
      return [{ scale: swing(1.035, 1, 1.035) }];
  }
}

type Props = {
  sticker: StatusSticker;
  size: number;
  /** Move for a few seconds, then rest. Never when the phone asks for less motion. */
  animate?: boolean;
};

export const StatusStickerArt = memo(function StatusStickerArt({ sticker, size, animate }: Props) {
  const reduced = useReducedMotion();
  const [t] = useState(() => new Animated.Value(0));
  const { friends, props, floaters, motion } = sticker.scene;
  const moving = animate === true && !reduced;

  useEffect(() => {
    if (!moving) return;
    const release = takePlaySlot();
    if (!release) return;
    const run = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: ROUND_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      { iterations: ROUNDS },
    );
    run.start(release);
    return () => {
      run.stop();
      t.setValue(0);
      release();
    };
  }, [moving, t]);

  const rise = t.interpolate({
    inputRange: [0, 0.45, 0.55, 1],
    outputRange: [0, (-9 * size) / 120, (5 * size) / 120, 0],
  });
  const fade = t.interpolate({ inputRange: [0, 0.45, 0.55, 1], outputRange: [1, 0, 0, 1] });

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={{ transform: movement(motion, t, size) }}>
        <Drawing layers={sceneLayers(friends, props)} size={size} />
      </Animated.View>
      {floaters ? (
        <Animated.View
          style={[styles.over, { opacity: fade, transform: [{ translateY: rise }] }]}
          pointerEvents="none"
        >
          <Drawing layers={floaters.map(itemLayer)} size={size} />
        </Animated.View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({ over: { position: 'absolute', top: 0, left: 0 } });
