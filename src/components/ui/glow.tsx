import { useId } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

/**
 * A soft light: a colour that fades to nothing, filling the box it is given. Drawn once with
 * react-native-svg (no blur, no shadow), so it costs a mid-range phone very little.
 */
export function Glow({
  color,
  opacity,
  style,
}: {
  color: string;
  opacity: number;
  style?: StyleProp<ViewStyle>;
}) {
  // Colons from useId are not valid inside `url(#...)`.
  const id = `glow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width="100%" height="100%" pointerEvents="none" style={[styles.glow, style]}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.4} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({ glow: { position: 'absolute' } });
