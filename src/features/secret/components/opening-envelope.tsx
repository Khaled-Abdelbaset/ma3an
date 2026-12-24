import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Icon } from '@/components/ui';
import { easingFor, useMotion } from '@/lib/motion';

import { OPENING } from '../logic';
import { PAPER } from '../night';
import { SEAL_SIZE } from './hold-seal';

/** Height of the envelope and of its flap, as parts of its width. */
const BODY = 0.64;
const FLAP = 0.4;
const BOB_MS = 3600;

type Props = {
  width: number;
  /** Starts the opening. It plays once and cannot be turned back. */
  opening: boolean;
  /** The heart seal, on the tip of the flap. It fades as the opening starts. */
  seal: ReactNode;
  /** 0 to 1 as the words appear. Owned by the caller, who draws the words. */
  words: Animated.Value;
  /** The words are fully visible. */
  onOpened: () => void;
};

/**
 * MA3-11 (MO6), the owner's design: an envelope floating in the night. Its flap lifts, the letter
 * rises out of it, and both fade as the words appear. With "remove animations" it stands still
 * and only fades. Drawn with views and SVG: the installed build has no Skia.
 */
export function OpeningEnvelope({ width, opening, seal, words, onOpened }: Props) {
  const { policy, reduced, duration } = useMotion();
  const [bob] = useState(() => new Animated.Value(0));
  const [sealed] = useState(() => new Animated.Value(1));
  const [flap] = useState(() => new Animated.Value(0));
  const [letter] = useState(() => new Animated.Value(0));
  const height = width * BODY;
  const flapHeight = width * FLAP;

  useEffect(() => {
    if (!policy.loops) {
      bob.setValue(0);
      return;
    }
    const half = (toValue: number) =>
      Animated.timing(bob, {
        toValue,
        duration: BOB_MS / 2,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => loop.stop();
  }, [policy.loops, bob]);

  useEffect(() => {
    if (!opening) return;
    const step = (value: Animated.Value, toValue: number, ms: number) =>
      Animated.timing(value, {
        toValue,
        duration: duration(ms),
        easing: easingFor('standard'),
        useNativeDriver: true,
      });
    const parts = [step(sealed, 0, OPENING.seal)];
    if (!reduced) parts.push(step(flap, 1, OPENING.flap), step(letter, 1, OPENING.letter));
    const animation = Animated.sequence([...parts, step(words, 1, OPENING.words)]);
    animation.start(({ finished }) => {
      if (finished) onOpened();
    });
    return () => animation.stop();
  }, [opening, reduced, duration, sealed, flap, letter, words, onOpened]);

  // The envelope has left before the words are half there.
  const leaving = words.interpolate({
    inputRange: [0, 0.45],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      style={{
        width,
        height,
        opacity: leaving,
        transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [5, -5] }) }],
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFill}
      >
        <View style={[styles.glow, { left: -width * 0.12, right: -width * 0.12 }]} />
        <Svg width={width} height={height} viewBox="0 0 100 64" style={StyleSheet.absoluteFill}>
          <Rect x="0" y="0" width="100" height="64" rx="5" fill={PAPER.back} />
        </Svg>

        {/* Lifted: the flap stands up behind the letter. */}
        <Animated.View
          style={{
            position: 'absolute',
            top: -flapHeight,
            transformOrigin: 'bottom',
            transform: [
              {
                scaleY: flap.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0, 0, 1],
                }),
              },
            ],
          }}
        >
          <Svg width={width} height={flapHeight} viewBox="0 0 100 40">
            <Path d="M2 40 L46 3 Q50 0 54 3 L98 40 Z" fill={PAPER.back} />
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.letter,
            {
              left: width * 0.07,
              right: width * 0.07,
              top: height * 0.08,
              height: height * 0.84,
              transform: [
                {
                  translateY: letter.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -height * 0.82],
                  }),
                },
              ],
            },
          ]}
        >
          <Icon name="heart" size={width * 0.09} color={PAPER.flap} />
          <View style={[styles.line, { width: '62%' }]} />
          <View style={[styles.line, { width: '44%' }]} />
        </Animated.View>

        <Svg width={width} height={height} viewBox="0 0 100 64" style={StyleSheet.absoluteFill}>
          <Path
            d="M0 5 Q0 1 3 3 L46 36 Q50 39 54 36 L97 3 Q100 1 100 5 L100 59 Q100 64 95 64 L5 64 Q0 64 0 59 Z"
            fill={PAPER.pocket}
          />
          <Path
            d="M2 62 L40 32 M98 62 L60 32"
            stroke={PAPER.fold}
            strokeWidth="0.8"
            strokeLinecap="round"
            fill="none"
          />
        </Svg>

        {/* Closed: the flap lies over the pocket. */}
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            transformOrigin: 'top',
            transform: [
              {
                scaleY: flap.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [1, 0, 0],
                }),
              },
            ],
          }}
        >
          <Svg width={width} height={flapHeight} viewBox="0 0 100 40">
            <Path
              d="M5 0 L95 0 Q100 0 97 3 L54 37 Q50 40 46 37 L3 3 Q0 0 5 0 Z"
              fill={PAPER.flap}
            />
          </Svg>
        </Animated.View>
      </View>

      <Animated.View
        pointerEvents={opening ? 'none' : 'box-none'}
        style={[styles.seal, { top: flapHeight - SEAL_SIZE / 2, opacity: sealed }]}
      >
        {seal}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    top: '-14%',
    bottom: '-14%',
    borderRadius: 999,
    backgroundColor: PAPER.flap,
    opacity: 0.1,
  },
  letter: {
    position: 'absolute',
    borderRadius: 6,
    backgroundColor: PAPER.letter,
    alignItems: 'center',
    paddingTop: '6%',
    gap: 8,
  },
  line: { height: 3, borderRadius: 2, backgroundColor: PAPER.line },
  seal: { position: 'absolute', left: 0, right: 0, height: SEAL_SIZE, alignItems: 'center' },
});
