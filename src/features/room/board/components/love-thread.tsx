import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/ui';

import { BOARD } from '../palette';

/** A dotted pink thread from one status circle to the other, with a small heart hanging on it. */
export function LoveThread() {
  const [width, setWidth] = useState(0);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.thread}
    >
      {width > 0 ? (
        <Svg width={width} height={32}>
          {/* The curve's lowest point is half way to its control point: y = 22. */}
          <Path
            d={`M 0 12 Q ${width / 2} 32 ${width} 12`}
            fill="none"
            stroke={BOARD.accent}
            strokeOpacity={0.7}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray="0.1 7"
          />
        </Svg>
      ) : null}
      <View style={styles.heart}>
        <Icon name="heart" size={14} color={BOARD.accent} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  thread: { alignSelf: 'stretch', height: 32 },
  heart: { position: 'absolute', top: 15, start: 0, end: 0, alignItems: 'center' },
});
