import { useContext } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { StickerSpace } from '../../stickers/space-context';
import { useRoomSound } from '../use-room-sounds';
import { OwnSoundButton } from './own-sound-button';

/**
 * One of our own sounds in the chat. A message keeps only the sound's id, so when its maker deletes
 * the sound the message stays and says so.
 */
export function OwnSoundMessage({
  soundId,
  label,
  onHold,
}: {
  soundId: string;
  label: string;
  onHold?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const spaceId = useContext(StickerSpace) ?? '';
  const { data: sound, isError, refetch } = useRoomSound(spaceId, soundId);

  if (sound) {
    return (
      <OwnSoundButton bubble sound={sound} onHold={onHold} label={`${label}. ${sound.name}`} />
    );
  }
  return (
    <Pressable
      onPress={isError ? () => void refetch() : undefined}
      onLongPress={onHold}
      style={[styles.note, { backgroundColor: theme.surfaceSoft }]}
    >
      <AppText color="textSecondary">
        {sound === null
          ? t('media.sound.removed')
          : isError
            ? `${t('media.sound.err.play')} ${t('common.retry')}`
            : t('media.kind.sound')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  note: {
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.two,
    borderRadius: Radius.lg,
  },
});
