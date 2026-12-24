import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import type { SoundId } from '../logic';
import { SOUNDS } from '../sounds';
import { SoundBubble } from './sound-bubble';

/** A built-in sound in the chat: the golden button. */
export function BuiltinSoundMessage({
  sound,
  label,
  onHold,
}: {
  sound: SoundId;
  label: string;
  onHold?: () => void;
}) {
  const { t } = useTranslation();
  const player = useAudioPlayer(SOUNDS[sound].source);
  const { playing } = useAudioPlayerStatus(player);

  function toggle() {
    if (playing) return player.pause();
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    void player.seekTo(0);
    player.play();
  }

  return (
    <SoundBubble
      icon={SOUNDS[sound].icon}
      name={t(`media.sound.${sound}`)}
      label={label}
      playing={playing}
      onPress={toggle}
      onHold={onHold}
    />
  );
}

/** One built-in sound in the picker: its picture and name; a tap plays it. */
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
