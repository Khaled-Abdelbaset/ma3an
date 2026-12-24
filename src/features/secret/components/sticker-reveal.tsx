import { useEffect, useState } from 'react';
import { Animated } from 'react-native';

import { StickerArt } from '@/features/room/components/sticker-art';
import { useStickerName } from '@/features/room/stickers/use-sticker-name';
import { haptic, spring, useMotion } from '@/lib/motion';

type Props = {
  id: string;
  size: number;
  /** The envelope has finished opening: pop out now. */
  play: boolean;
  onReady: () => void;
};

/**
 * MA3-11: the sticker of a secret pops out of the envelope and bounces twice; our own drawings
 * then move too. With "remove animations" it is simply there.
 */
export function StickerReveal({ id, size, play, onReady }: Props) {
  const { policy } = useMotion();
  const name = useStickerName(id);
  const [pop] = useState(() => new Animated.Value(0));
  const [hop] = useState(() => new Animated.Value(0));
  const moves = policy.transforms;

  useEffect(() => {
    if (!play || !moves) return;
    haptic.heavy();
    const jump = (toValue: number) =>
      Animated.timing(hop, { toValue, duration: 170, useNativeDriver: true });
    const animation = Animated.sequence([
      Animated.spring(pop, { toValue: 1, ...spring.bouncy, useNativeDriver: true }),
      jump(-22),
      jump(0),
      jump(-9),
      jump(0),
    ]);
    animation.start();
    return () => animation.stop();
  }, [play, moves, pop, hop]);

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      accessibilityLiveRegion="polite"
      style={
        moves
          ? {
              opacity: pop.interpolate({
                inputRange: [0, 0.3],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              }),
              transform: [
                { translateY: hop },
                { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
              ],
            }
          : null
      }
    >
      <StickerArt id={id} size={size} animate={play} ephemeral onReady={onReady} />
    </Animated.View>
  );
}
