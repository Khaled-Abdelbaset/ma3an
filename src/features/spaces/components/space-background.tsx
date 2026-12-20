import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { GradientFill } from '@/lib/gradient-fill';

import { PHOTO_SCRIM } from '../photo-scrim';
import type { SpaceBackground as Background } from '../appearance';

/**
 * F17: draws a space's background behind its children. A photo gets a very light veil all over
 * plus a soft shade that fades out under the top area, where the white text sits, so the photo
 * clearly shows (#27). Screens pass `background.text` to their text for the color case.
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
          <View style={[StyleSheet.absoluteFill, { backgroundColor: PHOTO_SCRIM.veil }]} />
          <View pointerEvents="none" style={styles.shade}>
            <GradientFill colors={[PHOTO_SCRIM.shadeTop, PHOTO_SCRIM.shadeBottom]} />
          </View>
        </>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { position: 'absolute', top: 0, start: 0, end: 0, height: '45%' },
});
