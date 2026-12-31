/** MA3-322: the scenes with pictures, sound and the envelope. */
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText, Candle, Entrance, Icon, WaxSeal, useWarm } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { ENVELOPE_ART, flapRoom } from '@/features/secret/components/envelope-art';
import { OpeningEnvelope } from '@/features/secret/components/opening-envelope';
import { useTranslation } from '@/i18n';

import { photoDuration } from '../steps';
import type { PartnerYear } from '../types';
import { Ink, Paper } from './parts';

/** The best photos, one polaroid at a time; it turns by itself or on a tap. */
export function Photos({ photos }: { photos: NonNullable<PartnerYear['photos']> }) {
  const { t, formatNumber, language } = useTranslation();
  const warm = useWarm();
  const [index, setIndex] = useState(0);
  const photo = photos[index % photos.length]!;

  useEffect(() => {
    if (photos.length < 2) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), photoDuration(photo));
    return () => clearTimeout(timer);
  }, [index, photo, photos.length]);

  const month = photo.month
    ? new Date(2000, photo.month - 1).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US', {
        month: 'long',
      })
    : null;

  const crown = photo.crown ? t('yearReport.crown', { place: formatNumber(photo.crown) }) : null;
  const says = [crown, month, photo.caption, t('yearReport.nextPhoto')].filter(Boolean);

  return (
    <Pressable
      onPress={() => setIndex((i) => i + 1)}
      accessibilityRole="imagebutton"
      accessibilityLabel={says.join('، ')}
      style={styles.stretch}
    >
      <Entrance key={photo.id}>
        <Paper tilt={index % 2 ? 2 : -2}>
          <Image source={photo.source} style={styles.photo} contentFit="cover" transition={250} />
          {crown ? (
            <View style={styles.crown}>
              <Icon name="crown" size={20} color={warm.inkMuted} />
              <Ink muted>{crown}</Ink>
            </View>
          ) : null}
          {photo.caption?.trim() ? <Ink>{photo.caption}</Ink> : null}
          {month ? <Ink muted>{month}</Ink> : null}
        </Paper>
      </Entrance>
    </Pressable>
  );
}

/** A sealed envelope that opens into the letter. In play-by-itself mode it opens on its own. */
export function Letter({ text, auto }: { text: string; auto: boolean }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [opening, setOpening] = useState(false);
  const [opened, setOpened] = useState(false);
  const [words] = useState(() => new Animated.Value(0));
  const size = Math.min(width * 0.72, 300);
  const onOpened = useCallback(() => setOpened(true), []);

  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => setOpening(true), 1200);
    return () => clearTimeout(timer);
  }, [auto]);

  return (
    <View style={[styles.stretch, styles.center]}>
      {opened ? null : (
        <View style={{ paddingTop: flapRoom(size) }}>
          <OpeningEnvelope
            width={size}
            opening={opening}
            words={words}
            onOpened={onOpened}
            seal={
              <WaxSeal
                source={ENVELOPE_ART.seal}
                label={t('yearReport.openSeal')}
                onDone={() => setOpening(true)}
              />
            }
          />
        </View>
      )}
      {opening ? (
        <Animated.View style={[styles.stretch, { opacity: words }]}>
          <Paper>
            <Ink>{text}</Ink>
          </Paper>
        </Animated.View>
      ) : (
        <AppText variant="caption" color="textSecondary" style={styles.centered}>
          {t('yearReport.openSeal')}
        </AppText>
      )}
    </View>
  );
}

export function Screenshot({ shot }: { shot: NonNullable<PartnerYear['screenshot']> }) {
  return (
    <Entrance index={1} style={styles.stretch}>
      <Paper tilt={1.5}>
        <Image source={shot.source} style={styles.shot} contentFit="contain" />
        {shot.caption ? <Ink>{shot.caption}</Ink> : null}
      </Paper>
    </Entrance>
  );
}

/** A voice message by candlelight. */
export function Voice({
  voice,
  auto,
}: {
  voice: NonNullable<PartnerYear['voice']>;
  auto: boolean;
}) {
  const { t } = useTranslation();
  const warm = useWarm();
  const player = useAudioPlayer(voice.source, { updateInterval: 150 });
  const status = useAudioPlayerStatus(player);
  const played = Math.min(1, (status.currentTime * 1000) / Math.max(1, voice.durationMs));

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    if (auto) player.play();
    else player.pause();
  }, [player, auto]);

  function toggle() {
    if (status.playing) return player.pause();
    if (status.didJustFinish || played >= 1) void player.seekTo(0);
    player.play();
  }

  return (
    <View style={[styles.stretch, styles.center]}>
      <Candle size={88} />
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={t(status.playing ? 'yearReport.pauseVoice' : 'yearReport.playVoice')}
        style={[styles.round, { backgroundColor: warm.iconDisc }]}
      >
        <Icon name={status.playing ? 'pause' : 'play'} size={36} color={warm.accent} />
      </Pressable>
      <View style={[styles.track, { backgroundColor: warm.card }]}>
        <View style={[styles.done, { width: `${played * 100}%`, backgroundColor: warm.accent }]} />
      </View>
    </View>
  );
}

/**
 * The video clip. The app has no video player installed yet, so without `player` this shows
 * the clip's still picture and says so.
 */
export function Video({
  video,
  player,
}: {
  video: NonNullable<PartnerYear['video']>;
  player?: ReactNode;
}) {
  const { t } = useTranslation();
  if (player) return <View style={styles.stretch}>{player}</View>;
  return (
    <Entrance style={styles.stretch}>
      <Paper tilt={-1}>
        {video.poster ? (
          <Image source={video.poster} style={styles.photo} contentFit="cover" />
        ) : null}
        <Ink muted>{t('yearReport.videoSoon')}</Ink>
      </Paper>
    </Entrance>
  );
}

const styles = StyleSheet.create({
  stretch: { alignSelf: 'stretch' },
  crown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.one },
  center: { alignItems: 'center', gap: Spacing.four },
  centered: { textAlign: 'center' },
  photo: { width: '100%', aspectRatio: 1, borderRadius: Radius.sm },
  shot: { width: '100%', height: 320 },
  round: {
    width: MinTarget * 1.5,
    height: MinTarget * 1.5,
    borderRadius: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { alignSelf: 'stretch', height: 6, borderRadius: Radius.pill, overflow: 'hidden' },
  done: { height: '100%' },
});
