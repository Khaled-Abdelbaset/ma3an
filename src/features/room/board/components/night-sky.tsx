import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { BOARD } from '../palette';

/** Across, down (both in percent), size and strength of each star. */
const STARS = [
  [8, 22, 2, 0.5],
  [23, 14, 3, 0.35],
  [41, 27, 2, 0.45],
  [67, 19, 2, 0.6],
  [86, 31, 3, 0.4],
  [15, 47, 2, 0.3],
  [74, 44, 2, 0.35],
  [33, 61, 3, 0.3],
  [91, 58, 2, 0.5],
  [56, 72, 2, 0.35],
  [12, 79, 3, 0.45],
  [79, 83, 2, 0.3],
] as const;

/**
 * A few tiny warm stars behind the drawing. Only decoration: it takes no touches and is no part
 * of the drawing that is saved.
 */
export const NightSky = memo(function NightSky() {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {STARS.map(([x, y, size, opacity]) => (
        <View
          key={`${x}-${y}`}
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: `${y}%`,
            width: size,
            height: size,
            borderRadius: size,
            backgroundColor: BOARD.star,
            opacity,
          }}
        />
      ))}
    </View>
  );
});
