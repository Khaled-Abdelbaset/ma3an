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
  useCompetingGestures,
  usePanGesture,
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
import type { Place } from '../scene';

const SHEET = require('../../../../../assets/memories/forest-sprites.png');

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
  dark,
  still,
  onTap,
  label,
}: {
  size: Size;
  rig: SharedValue<Rig>;
  place: Place;
  limits: Limits;
  scene: Scene;
  photos: readonly (SkImage | null)[];
  dark: boolean;
  /** Reduced motion, or the screen is not the one in front. */
  still: boolean;
  onTap: (x: number, y: number) => void;
  label: string;
}) {
  const sheet = useImage(SHEET);
  const look = useMemo<Look>(() => ({ dark, stars: stars() }), [dark]);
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
      if (!sheet) return;
      const now = rig.get();
      paintWorld(canvas, viewOf(now, size), now[3], scene, sheet, photos, look);
    }),
  );
  const air = useDerivedValue(() => {
    const at = time.get();
    return record(size, (canvas) => {
      'worklet';
      if (sheet && !still) paintAir(canvas, size.width, size.height, at, sheet, look);
    });
  });

  const pan = usePanGesture({
    minDistance: 6,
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
  const gesture = useCompetingGestures(pan, tap);

  return (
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
  );
}
