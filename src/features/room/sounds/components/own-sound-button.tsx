import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { clockText } from '../../media/clock-text';
import type { RoomSound } from '../api';
import { SoundBubble } from '../../media/components/sound-bubble';
import { soundIcon } from '../logic';
import { useSoundLink } from '../use-room-sounds';

/** Mounted on the first tap only, so a list holds no player per sound. Draws nothing. */
function Playing({
  uri,
  taps,
  onState,
}: {
  uri: string;
  taps: number;
  onState: (playing: boolean) => void;
}) {
  const player = useAudioPlayer(uri);
  const { playing } = useAudioPlayerStatus(player);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  }, []);
  // Every tap starts it from the beginning, or stops it while it plays.
  useEffect(() => {
    if (player.playing) return player.pause();
    if (player.currentTime > 0) void player.seekTo(0);
    player.play();
  }, [player, taps]);
  useEffect(() => {
    onState(playing);
  }, [onState, playing]);
  return null;
}

/** One of our own sounds: its picture, name and length; a tap plays it, another stops it. */
export function OwnSoundButton({
  sound,
  onHold,
  holdLabel,
  label,
  bubble = false,
}: {
  /** In the chat: the golden button rather than the picker's row. */
  bubble?: boolean;
  sound: RoomSound;
  onHold?: () => void;
  /** What holding does, for a screen reader. */
  holdLabel?: string;
  label?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [taps, setTaps] = useState(0);
  const [playing, setPlaying] = useState(false);
  const link = useSoundLink(sound, taps > 0);
  const player =
    taps > 0 && link.data ? <Playing uri={link.data} taps={taps} onState={setPlaying} /> : null;

  function tap() {
    if (link.isError) void link.refetch();
    setTaps((n) => n + 1);
  }

  if (bubble) {
    return (
      <View style={styles.box}>
        <SoundBubble
          icon={soundIcon(sound.icon)}
          name={sound.name}
          detail={clockText(sound.duration_ms)}
          label={label ?? sound.name}
          playing={playing}
          loading={link.isFetching && !link.data}
          onPress={tap}
          onHold={onHold}
        />
        {link.isError ? (
          <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
            {t('media.sound.err.play')}
          </AppText>
        ) : null}
        {player}
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ?? sound.name}
        accessibilityActions={
          onHold && holdLabel ? [{ name: 'longpress', label: holdLabel }] : undefined
        }
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'longpress') onHold?.();
        }}
        onPress={tap}
        onLongPress={onHold}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.surfaceSoft },
          pressed && styles.pressed,
        ]}
      >
        {link.isFetching && !link.data ? (
          <ActivityIndicator color={theme.couple} accessibilityLabel={t('polish.loading')} />
        ) : (
          <Icon name={playing ? 'stop' : soundIcon(sound.icon)} size={28} color={theme.couple} />
        )}
        <AppText variant="label" numberOfLines={1} style={styles.name}>
          {sound.name}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {clockText(sound.duration_ms)}
        </AppText>
      </Pressable>
      {link.isError ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {t('media.sound.err.play')}
        </AppText>
      ) : null}
      {player}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.half },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTarget + Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  name: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
