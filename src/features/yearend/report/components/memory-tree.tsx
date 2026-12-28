import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useWarm } from '@/components/ui';
import { Glow } from '@/components/ui/glow';

/** Where the lit leaves hang, in the 200 x 180 drawing. */
const LEAVES = [
  [52, 66],
  [74, 40],
  [102, 28],
  [132, 42],
  [152, 68],
  [126, 74],
  [96, 58],
  [70, 82],
  [142, 94],
  [58, 98],
] as const;

/** An illustrated memory tree with warm lights, for midnight. Decorative. */
export function MemoryTree() {
  const warm = useWarm();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: '80%', aspectRatio: 200 / 180 }}
    >
      <Glow color={warm.goldGlow} opacity={0.45} />
      <Svg width="100%" height="100%" viewBox="0 0 200 180">
        <Path
          d="M92 176c6-22 6-44 2-60-12-8-28-12-38-24 16 4 28 8 36 14-2-18-12-30-20-44 14 12 22 24 28 36 2-22 0-42 2-64 6 22 8 44 8 66 8-16 18-28 34-38-8 18-20 30-30 48 10-6 24-10 38-12-14 12-30 18-42 28-4 16-2 34 4 50Z"
          fill="#7A4E35"
        />
        {LEAVES.map(([x, y], i) => (
          <Circle key={`h${i}`} cx={x} cy={y} r="13" fill={warm.roseGlow} opacity={0.28} />
        ))}
        {LEAVES.map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r="4.5" fill={i % 2 ? '#FFE3A8' : '#FFB7C6'} />
        ))}
      </Svg>
    </View>
  );
}
