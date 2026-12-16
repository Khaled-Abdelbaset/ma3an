import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { GradientFill } from '@/lib/gradient-fill';

import type { SpaceBackground as Background } from '../appearance';

/**
 * F17: draws a space's background behind its children. A photo gets a dark scrim so white text
 * stays readable on any picture. Screens pass `background.text` to their text for the color case.
 */
export function SpaceBackground({
  background,
  photoUrl,
  gradient,
  style,
  children,
}: {
  background: Background;
  photoUrl: string | null;
  /** Default fill for a space with no color or photo; flat first color if the native module is missing. */
  gradient?: readonly [string, string] | null;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const color = background.kind === 'color' ? background.color : undefined;
  return (
    <View style={[styles.fill, color ? { backgroundColor: color } : null, style]}>
      {background.kind === 'none' && gradient ? <GradientFill colors={gradient} /> : null}
      {background.kind === 'photo' && photoUrl ? (
        <>
          <Image source={{ uri: photoUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={[StyleSheet.absoluteFill, styles.scrim]} />
        </>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)' },
});
