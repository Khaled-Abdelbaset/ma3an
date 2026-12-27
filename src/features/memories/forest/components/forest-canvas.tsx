import {
  Canvas,
  Picture,
  Skia,
  useImage,
  type SkCanvas,
  type SkImage,
} from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useCompetingGestures,
  usePanGesture,
  usePinchGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import { climbRig, orbitRig, viewOf, walkRig, type Rig, type Size, type Walk } from '../camera';
import type { Scene } from '../frame';
import { paintAir, paintWorld, type Look } from '../paint';
import type { Season } from '../model';
import type { Place } from '../scene';
import type { Sky } from '../sky';

const SHEET = require('../../../../../assets/memories/forest-sprites.webp');
const BARK = require('../../../../../assets/memories/forest-bark.webp');
const GROUND = require('../../../../../assets/memories/forest-ground.webp');

/** Where a finger can take the eye. */
export type Limits = { walk: Walk; orbit: [number, number]; climb: [number, number] };

/** The same stars every night. */
function stars(): Look['stars'] {
  let seed = 5;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: 70 }, () => ({ x: next(), y: next(), r: 0.5 + next() }));
}

function record(size: Size, draw: (canvas: SkCanvas) => void) {
  'worklet';
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, size.width, size.height));
  draw(canvas);
  return recorder.finishRecordingAsPicture();
}

export function ForestCanvas({
  size,
  rig,
  place,
  limits,
  scene,
  photos,
  sky,
  still,
  grow,
  season,
  onTap,
  label,
}: {
  size: Size;
  rig: SharedValue<Rig>;
  place: Place;
  limits: Limits;
  scene: Scene;
  photos: readonly (SkImage | null)[];
  /** By the phone's clock. */
  sky: Sky;
  /** Reduced motion, or the screen is not the one in front. */
  still: boolean;
  /** 0..1 while a new memory comes into leaf, otherwise 1. */
  grow: SharedValue<number>;
  season: Season;
  onTap: (x: number, y: number) => void;
  label: string;
}) {
  const sheet = useImage(SHEET);
  const bark = useImage(BARK);
  const ground = useImage(GROUND);
  const look = useMemo<Look>(() => ({ sky, stars: stars() }), [sky]);
  const time = useSharedValue(0);
  const clock = useFrameCallback((info) => {
    time.set(info.timeSinceFirstFrame);
  }, false);
  useEffect(() => {
    clock.setActive(!still);
  }, [still, clock]);

  const world = useDerivedValue(() =>
    record(size, (canvas) => {
      'worklet';
      if (!sheet || !bark || !ground) return;
      const now = rig.get();
      const art = { sheet, bark, ground };
      paintWorld(canvas, viewOf(now, size), now[3], scene, art, photos, look, grow.get());
    }),
  );
  const air = useDerivedValue(() => {
    const at = time.get();
    return record(size, (canvas) => {
      'worklet';
      if (sheet && !still) paintAir(canvas, size.width, size.height, at, sheet, look, season);
    });
  });

  const pan = usePanGesture({
    minDistance: 6,
    // Two fingers are for coming nearer.
    maxPointers: 1,
    onUpdate: (e) => {
      'worklet';
      const now = rig.get();
      if (place === 'forest') {
        rig.set(walkRig(now, -e.changeX * 0.005, e.changeY * 0.09, limits.walk));
      } else if (place === 'tree') {
        rig.set(orbitRig(now, e.changeX * 0.01, e.changeY * 0.06, ...limits.orbit));
      } else {
        rig.set(climbRig(now, e.changeX * 0.008, e.changeY * 0.018, ...limits.climb));
      }
    },
  });
  const tap = useTapGesture({
    runOnJS: true,
    maxDistance: 8,
    onActivate: (e) => onTap(e.x, e.y),
  });
  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      const now = rig.get();
      // Fingers apart bring the eye nearer: by walking in the forest, by closing in elsewhere.
      if (place === 'forest') {
        rig.set(walkRig(now, 0, (e.scaleChange - 1) * 14, limits.walk));
      } else {
        const [from, to] = place === 'tree' ? limits.orbit : [5, 18];
        rig.set(orbitRig(now, 0, now[4] - now[4] / e.scaleChange, from, to));
      }
    },
  });
  const gesture = useCompetingGestures(pinch, pan, tap);

  return (
    // Android hands touches to gestures only inside this root, and the app has none above.
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={gesture}>
        <View
          style={StyleSheet.absoluteFill}
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={label}
        >
          <Canvas style={StyleSheet.absoluteFill}>
            <Picture picture={world} />
            <Picture picture={air} />
          </Canvas>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
