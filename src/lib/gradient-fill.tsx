import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type LinearGradientComponent = (props: {
  colors: readonly [string, string, ...string[]];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  style?: StyleProp<ViewStyle>;
}) => React.ReactElement;

/**
 * `expo-linear-gradient` is a native module. A dev build made before it was added does not
 * contain it, and importing it there throws. So it is required lazily and, when missing, the
 * gradient falls back to the flat first color and the app keeps working.
 */
function loadLinearGradient(): LinearGradientComponent | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-linear-gradient') as { LinearGradient?: LinearGradientComponent };
    return mod.LinearGradient ?? null;
  } catch {
    return null;
  }
}

// Resolved once at load (inside try/catch), so a render never builds a component.
const LinearGradient = loadLinearGradient();

/** Fills its parent top to bottom from `colors[0]` to `colors[1]`; flat `colors[0]` if unavailable. */
export function GradientFill({ colors }: { colors: readonly [string, string] }) {
  if (!LinearGradient) {
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors[0] }]}
      />
    );
  }
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}
