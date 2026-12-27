/** One thing from the month: what it is, its words, its picture or voice. */
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { sitFileUri } from '../api';
import { CATEGORY_ICON, categoryLabel, FACE_EMOJI, faceLabel } from '../format';
import type { SitItem } from '../types';

function useSitFile(spaceId: string, item: SitItem): string | null {
  const [uri, setUri] = useState<string | null>(null);
  const file = item.value?.file;
  const kind = item.mediaKind;
  const id = file?.id;
  useEffect(() => {
    let live = true;
    if (file && kind) void sitFileUri(spaceId, file, kind).then((found) => live && setUri(found));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a file never changes under its id
  }, [spaceId, id, kind]);
  return uri;
}

export function VoicePlay({ uri }: { uri: string }) {
  const { t } = useTranslation();
  const player = useAudioPlayer(uri, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  async function toggle() {
    if (status.playing) return player.pause();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (status.didJustFinish || status.currentTime >= status.duration) await player.seekTo(0);
    player.play();
  }
  return (
    <Button
      title={t(status.playing ? 'sit.voice.pause' : 'sit.voice.play')}
      icon={status.playing ? 'pause' : 'play'}
      variant="secondary"
      onPress={() => void toggle()}
    />
  );
}

export function ItemCard({
  spaceId,
  item,
  who,
  children,
}: {
  spaceId: string;
  item: SitItem;
  /** Whose it is, when both are on one screen. */
  who?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const uri = useSitFile(spaceId, item);
  const value = item.value;
  const face = item.slot === 'face' ? value?.face : undefined;
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        {value?.category ? <Icon name={CATEGORY_ICON[value.category]} color="coupleText" /> : null}
        <AppText variant="bodyStrong" color="coupleText">
          {value?.category ? t(categoryLabel(value.category)) : t(`sit.slot.${item.slot}`)}
          {who ? ` · ${who}` : ''}
        </AppText>
      </View>
      {!value ? <AppText color="textSecondary">{t('sit.cannotOpen')}</AppText> : null}
      {face ? (
        <AppText
          variant="title"
          style={styles.face}
          accessibilityLabel={t(faceLabel(face))}
        >{`${FACE_EMOJI[face]} ${t(faceLabel(face))}`}</AppText>
      ) : null}
      {value?.text ? <AppText>{value.text}</AppText> : null}
      {uri && item.mediaKind === 'photo' ? (
        <Image
          source={{ uri }}
          style={styles.photo}
          contentFit="cover"
          accessibilityLabel={t('sit.photo')}
        />
      ) : null}
      {uri && item.mediaKind === 'voice' ? <VoicePlay uri={uri} /> : null}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  face: { textAlign: 'center' },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 16 },
});
