import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useMotion } from '@/lib/motion';

const SIZE = 78;

/** One soft ring around the sound, rippling outwards while it plays. */
function Ring({ grow, playing }: { grow: number; playing: boolean }) {
  const theme = useTheme();
  const { policy } = useMotion();
  const [wave] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!playing || !policy.transforms) return;
    const loop = Animated.loop(
      Animated.timing(wave, { toValue: 1, duration: 900, useNativeDriver: true }),
    );
    loop.start();
    return () => {
      loop.stop();
      wave.setValue(0);
    };
  }, [playing, policy.transforms, wave]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        {
          width: SIZE + grow,
          height: SIZE + grow,
          borderRadius: (SIZE + grow) / 2,
          borderColor: theme.honey,
          opacity: wave.interpolate({
            inputRange: [0, 1],
            outputRange: [grow > 14 ? 0.3 : 0.6, 0],
          }),
          transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] }) }],
        },
      ]}
    />
  );
}

/**
 * MA3-322: a little sound in the chat, unlike any other message: a golden round button with its
 * picture, rings that ripple while it plays, and its name under it. Gold is only for sounds.
 */
export function SoundBubble({
  icon,
  name,
  detail,
  label,
  playing,
  loading = false,
  onPress,
  onHold,
}: {
  icon: IconName;
  name: string;
  /** The length, where it is known. */
  detail?: string;
  label: string;
  playing: boolean;
  loading?: boolean;
  onPress: () => void;
  onHold?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.box}>
      <View style={styles.stage}>
        <Ring grow={12} playing={playing} />
        <Ring grow={24} playing={playing} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          onLongPress={onHold}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.honey },
            pressed && styles.pressed,
          ]}
        >
          {loading ? (
            <ActivityIndicator color={theme.text} />
          ) : (
            <Icon name={playing ? 'stop' : icon} size={32} color="text" />
          )}
        </Pressable>
      </View>
      <AppText variant="label" numberOfLines={1}>
        {name}
      </AppText>
      {detail ? (
        <AppText variant="caption" color="textSecondary">
          {detail}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', maxWidth: 180 },
  stage: {
    width: SIZE + 28,
    height: SIZE + 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: { position: 'absolute', borderWidth: 2 },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
});
