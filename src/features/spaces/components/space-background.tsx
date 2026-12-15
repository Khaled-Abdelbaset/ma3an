import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SpaceBackground as Background } from '../appearance';

/**
 * F17: draws a space's background behind its children. A photo gets a dark scrim so white text
 * stays readable on any picture. Screens pass `background.text` to their text for the color case.
 */
export function SpaceBackground({
  background,
  photoUrl,
  style,
  children,
}: {
  background: Background;
  photoUrl: string | null;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const color = background.kind === 'color' ? background.color : undefined;
  return (
    <View style={[styles.fill, color ? { backgroundColor: color } : null, style]}>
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
