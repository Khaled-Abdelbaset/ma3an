import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { memo, useContext, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { SOFT_RADIUS } from '@/components/ui/soft';
import { MinTarget, Radius, Spacing, hitSlopFor } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatClockTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { Stamp } from '../../components/stamp';
import type { ThreadItem } from '../../logic';
import { OwnSoundMessage } from '../../sounds/components/own-sound-message';
import { ownSoundId } from '../../sounds/logic';
import { StickerSpace } from '../../stickers/space-context';
import { mediaRecord } from '../../local/media';
import { markVoicePlayed } from '../api';
import { isSoundId, photoPath, stampInBox, voicePath, type MessageMedia } from '../logic';
import { useMediaFile } from '../use-media-file';
import { PhotoViewer } from './photo-viewer';
import { BuiltinSoundMessage } from './sound-button';
import { VoicePlayer } from './voice-player';

const PHOTO_WIDTH = 220;

type Props = {
  item: Extract<ThreadItem, { type: 'message' }> & { media: MessageMedia };
  partnerName: string;
  starred: boolean;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
  onLongPress: (messageId: string) => void;
};

/** The row of a sent photo or voice note; not asked for while it is still on this phone. */
function useMediaRow(spaceId: string, media: MessageMedia, pending: boolean) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.roomMedia(userId, media.id),
    queryFn: async () => unwrap(await mediaRecord({ userId, spaceId }, media.id)),
    enabled: !pending && media.kind !== 'sound' && !!userId,
    ...cacheOptions('room'),
    // The details never change; only clearing old notes removes them.
    staleTime: 5 * 60 * 1000,
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
}

/** A photo, voice note or little sound in the chat, with the time and my tick. */
export const MediaMessage = memo(function MediaMessage({
  item,
  partnerName,
  starred,
  onRetry,
  onDiscard,
  onLongPress,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const spaceId = useContext(StickerSpace) ?? '';
  const { media } = item;
  const failed = item.tick === 'failed';
  const pending = item.id === null;
  const row = useMediaRow(spaceId, media, pending);
  const cleared = !pending && media.kind !== 'sound' && row.data === null;
  const local = media.photo;
  const thumb = useMediaFile(
    media.kind === 'photo' && !pending && row.data ? photoPath(spaceId, media.id, true) : null,
  );
  const [viewing, setViewing] = useState(false);
  // The bubble shows the photo itself: the small one is blurry at this size.
  const full = useMediaFile(
    media.kind === 'photo' && !pending && row.data ? photoPath(spaceId, media.id) : null,
  );
  const voice = useMediaFile(
    media.kind === 'voice' && !pending && row.data ? voicePath(spaceId, media.id) : null,
  );

  const time = formatClockTime(item.createdAt);
  const state = item.tick ? t(`room.tick.${item.tick}` as MessageKey) : '';
  const name = t(`media.kind.${media.kind}`);
  const label = item.mine
    ? t('room.a11yMine', { text: name, time, state })
    : t('room.a11yTheirs', { name: partnerName, text: name, time });
  const hold = item.id === null ? undefined : () => onLongPress(item.id as string);

  const width = local?.width ?? row.data?.width ?? 1;
  const height = local?.height ?? row.data?.height ?? 1;
  // Very tall and very wide pictures are cropped in the list; the viewer shows all of it.
  const ratio = Math.min(1.8, Math.max(0.6, width / height));
  const uploading = item.tick === 'sending' && media.progress !== undefined;

  const ownSound = media.kind === 'sound' ? ownSoundId(media.id) : null;

  const boxed = stampInBox(media.kind, cleared);
  const meta = (
    <Stamp
      time={time}
      tick={item.tick}
      starred={starred}
      chip={media.kind === 'sound' ? { mine: item.mine } : undefined}
    >
      {uploading ? (
        <AppText variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
          {t('media.uploading', { percent: formatNumber(Math.round(media.progress! * 100)) })}
        </AppText>
      ) : null}
    </Stamp>
  );
  // A voice note has the stamp on the line with its length.
  const inVoice = media.kind === 'voice' && !cleared;

  let body;
  if (cleared) {
    body = <AppText color="textSecondary">{t('media.cleared')}</AppText>;
  } else if (media.kind === 'photo') {
    body = (
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={failed ? `${label}. ${t('room.tapToRetry')}` : label}
        accessibilityHint={hold ? t('room.holdForOptions') : undefined}
        onPress={failed ? () => onRetry(item.clientId) : () => setViewing(true)}
        onLongPress={hold}
      >
        <Image
          source={local ? { uri: local.uri } : full}
          // The small one, while the photo is on its way or when it cannot be fetched.
          placeholder={local ? { uri: local.thumbUri } : thumb}
          placeholderContentFit="cover"
          style={[
            styles.photo,
            { height: PHOTO_WIDTH / ratio, backgroundColor: theme.surfaceSoft },
          ]}
          contentFit="cover"
          cachePolicy={local ? 'memory' : 'memory-disk'}
          recyclingKey={media.id}
        />
      </Pressable>
    );
  } else if (media.kind === 'voice') {
    body = (
      <VoicePlayer
        uri={media.voice?.uri ?? voice?.uri ?? null}
        durationMs={media.voice?.durationMs ?? row.data?.duration_ms ?? 0}
        waveform={media.voice?.waveform ?? row.data?.waveform ?? []}
        onHold={hold}
        stamp={meta}
        // Only the partner's playing is news to the one who sent it.
        onPlayed={item.mine || pending ? undefined : () => void markVoicePlayed(media.id)}
      />
    );
  } else if (ownSound) {
    body = <OwnSoundMessage soundId={ownSound} onHold={hold} label={label} />;
  } else if (isSoundId(media.id)) {
    body = <BuiltinSoundMessage sound={media.id} onHold={hold} label={label} />;
  } else {
    body = <AppText color="textSecondary">{t('room.unsupported')}</AppText>;
  }

  return (
    <View style={[styles.row, item.mine ? styles.mine : styles.theirs]}>
      {boxed ? (
        // Not one element for a screen reader: the buttons inside stay reachable.
        <Pressable
          accessible={false}
          onLongPress={hold}
          style={[
            styles.box,
            { backgroundColor: item.mine ? theme.blush : theme.pill },
            failed && { backgroundColor: theme.errorSoft },
          ]}
        >
          {body}
          {inVoice ? null : <View style={styles.boxMeta}>{meta}</View>}
        </Pressable>
      ) : media.kind === 'sound' ? (
        // Like a sticker: no box, and a long press anywhere on it still picks the message.
        <Pressable accessible={false} onLongPress={hold} style={styles.sound}>
          {body}
        </Pressable>
      ) : (
        body
      )}
      {boxed ? null : meta}
      {failed ? (
        <View style={styles.failed}>
          <Pressable accessibilityRole="button" onPress={() => onRetry(item.clientId)}>
            <AppText variant="caption" color="error" style={styles.failedText}>
              {`${item.error ?? ''} ${t('room.tapToRetry')}`.trim()}
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('room.discard')}
            hitSlop={hitSlopFor(MinTarget - Spacing.three)}
            onPress={() => onDiscard(item.clientId)}
          >
            <AppText variant="label" color="textSecondary">
              {t('common.delete')}
            </AppText>
          </Pressable>
        </View>
      ) : null}
      {media.kind === 'photo' ? (
        <PhotoViewer
          source={viewing ? (local ? { uri: local.uri } : full) : null}
          onClose={() => setViewing(false)}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingVertical: 3, gap: Spacing.half },
  mine: { alignItems: 'flex-end' },
  theirs: { alignItems: 'flex-start' },
  // The picture alone: no frame around it, only soft corners.
  photo: { width: PHOTO_WIDTH, borderRadius: Radius.lg },
  box: {
    maxWidth: '86%',
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.snug - 2,
    borderRadius: SOFT_RADIUS,
    gap: Spacing.half,
  },
  boxMeta: { alignSelf: 'flex-end' },
  sound: { alignItems: 'center' },
  failed: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, maxWidth: '82%' },
  failedText: { flexShrink: 1 },
});
