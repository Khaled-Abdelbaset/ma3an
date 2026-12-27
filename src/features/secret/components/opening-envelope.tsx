import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { easingFor, useMotion } from '@/lib/motion';

import { OPENING } from '../logic';
import {
  BODY,
  ENVELOPE_ART,
  LETTER_RISE,
  SEAL_AT,
  bodyHeight,
  frameStyle,
  hinge,
} from './envelope-art';
import { SEAL_SIZE } from './hold-seal';

const BOB_MS = 3600;

type Props = {
  width: number;
  /** Starts the opening. It plays once and cannot be turned back. */
  opening: boolean;
  /** The wax seal, on the tip of the flap. It fades as the opening starts. */
  seal: ReactNode;
  /** 0 to 1 as the words appear. Owned by the caller, who draws the words. */
  words: Animated.Value;
  /** The words are fully visible. */
  onOpened: () => void;
};

/**
 * MA3-11 (MO6), the owner's design: an envelope floating in the night. Its flap lifts, the letter
 * rises out of it, and both fade as the words appear. With "remove animations" it stands still
 * and only fades. The layers are the app's envelope pictures (V10-17).
 */
export function OpeningEnvelope({ width, opening, seal, words, onOpened }: Props) {
  const { policy, reduced, duration } = useMotion();
  const [bob] = useState(() => new Animated.Value(0));
  const [sealed] = useState(() => new Animated.Value(1));
  const [flap] = useState(() => new Animated.Value(0));
  const [letter] = useState(() => new Animated.Value(0));
  const height = bodyHeight(width);
  const layer = frameStyle(width);
  const transformOrigin = hinge(width);
  // What is inside shows only once the flap starts to lift, so nothing peeks past its edges.
  const within = flap.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] });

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
        <Animated.Image source={ENVELOPE_ART.back} style={layer} fadeDuration={0} />

        {/* Lifted: the flap stands up behind the letter. */}
        <Animated.Image
          source={ENVELOPE_ART.flapUp}
          fadeDuration={0}
          style={[
            layer,
            {
              transformOrigin,
              transform: [
                { scaleY: flap.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) },
              ],
            },
          ]}
        />
        <Animated.Image
          source={ENVELOPE_ART.inside}
          style={[layer, { opacity: within }]}
          fadeDuration={0}
        />

        <Animated.Image
          source={ENVELOPE_ART.letter}
          fadeDuration={0}
          style={[
            layer,
            {
              opacity: within,
              transform: [
                {
                  translateY: letter.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, (-LETTER_RISE * width) / BODY.width],
                  }),
                },
              ],
            },
          ]}
        />
        <Animated.Image source={ENVELOPE_ART.pocket} style={layer} fadeDuration={0} />

        {/* Closed: the flap lies over the pocket. */}
        <Animated.Image
          source={ENVELOPE_ART.flap}
          fadeDuration={0}
          style={[
            layer,
            {
              transformOrigin,
              transform: [
                { scaleY: flap.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] }) },
              ],
            },
          ]}
        />
      </View>

      <Animated.View
        pointerEvents={opening ? 'none' : 'box-none'}
        style={[styles.seal, { top: height * SEAL_AT - SEAL_SIZE / 2, opacity: sealed }]}
      >
        {seal}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  seal: { position: 'absolute', left: 0, right: 0, height: SEAL_SIZE, alignItems: 'center' },
});
