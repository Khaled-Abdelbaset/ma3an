import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import type { SoundId } from '../logic';
import { SOUNDS } from '../sounds';

/** One built-in sound: its picture and name; a tap plays it. */
export function SoundButton({
  sound,
  onPress,
  onHold,
  label,
}: {
  sound: SoundId;
  /** Instead of playing: the picker sends on tap. */
  onPress?: () => void;
  onHold?: () => void;
  label?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const player = useAudioPlayer(SOUNDS[sound].source);
  const name = t(`media.sound.${sound}`);

  function play() {
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    void player.seekTo(0);
    player.play();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? name}
      onPress={onPress ?? play}
      onLongPress={onHold}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.surfaceSoft },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={SOUNDS[sound].icon} size={28} color={theme.couple} />
      <AppText variant="label">{name}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTarget + Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.6 },
});
