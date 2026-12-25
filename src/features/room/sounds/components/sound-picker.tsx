import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, IconButton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { Appear } from '../../components/smooth';
import { SoundButton } from '../../media/components/sound-button';
import { SOUND_IDS, type SoundItem } from '../../media/logic';
import type { RoomSound } from '../api';
import { SOUNDS_PER_ROOM, ownSoundItem } from '../logic';
import { useRoomSounds } from '../use-room-sounds';
import { OwnSoundButton } from './own-sound-button';

type Props = {
  spaceId: string;
  onSend: (sound: SoundItem) => void;
  /** Opens the screens that make a new one. */
  onMake: () => void;
};

/** The little sounds: ours first, then the built-in ones. Tap to hear, the arrow sends. */
export function SoundPicker({ spaceId, onSend, onMake }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const own = useRoomSounds(spaceId);
  /** The sound whose deletion is being confirmed, in the same sheet. */
  const [leaving, setLeaving] = useState<RoomSound | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove(sound: RoomSound) {
    setBusy(true);
    const failed = await own.remove(sound.id);
    setBusy(false);
    setError(failed);
    if (failed === null) setLeaving(null);
  }

  if (leaving) {
    return (
      <View style={styles.list}>
        <AppText variant="heading" accessibilityRole="header">
          {t('media.sound.remove.title', { name: leaving.name })}
        </AppText>
        <AppText color="textSecondary">{t('media.sound.remove.hint')}</AppText>
        {error ? <Banner tone="error" message={error} /> : null}
        <Button
          title={t('media.sound.remove.confirm')}
          variant="danger"
          loading={busy}
          onPress={() => void remove(leaving)}
        />
        <Button
          title={t('media.sound.remove.keep')}
          variant="ghost"
          disabled={busy}
          onPress={() => {
            setError(null);
            setLeaving(null);
          }}
        />
      </View>
    );
  }

  const row = (key: string, name: string, item: SoundItem, button: React.ReactNode) => (
    <View key={key} style={styles.sound}>
      <View style={styles.flex}>{button}</View>
      <IconButton
        icon="send"
        size={22}
        tone="primary"
        accessibilityLabel={t('media.sound.send', { name })}
        onPress={() => onSend(item)}
      />
    </View>
  );
  const mine = own.sounds.some((sound) => sound.created_by === own.userId);

  return (
    <View style={styles.list}>
      <View style={styles.heading}>
        <AppText variant="heading" accessibilityRole="header">
          {t('media.menu.sound')}
        </AppText>
        {/* Beside the title, so nothing moves when it comes and goes. */}
        {own.loading ? (
          <ActivityIndicator color={theme.primary} accessibilityLabel={t('polish.loading')} />
        ) : null}
      </View>
      <AppText color="textSecondary">{t('media.sound.hint')}</AppText>
      {own.sounds.length >= SOUNDS_PER_ROOM ? (
        <Banner tone="info" message={t('media.sound.full')} />
      ) : (
        <Button
          title={t('media.sound.make')}
          icon="microphone-plus"
          variant="secondary"
          onPress={onMake}
        />
      )}
      {own.error && !own.loaded ? (
        <Button title={t('common.retry')} variant="ghost" size="md" onPress={own.reload} />
      ) : null}
      {own.sounds.length > 0 ? (
        <Appear style={styles.list}>
          <AppText variant="label" color="coupleText" accessibilityRole="header">
            {t('media.sound.ours')}
          </AppText>
          {own.sounds.map((sound) =>
            row(
              sound.id,
              sound.name,
              ownSoundItem(sound.id),
              <OwnSoundButton
                sound={sound}
                holdLabel={t('media.sound.remove.confirm')}
                onHold={sound.created_by === own.userId ? () => setLeaving(sound) : undefined}
              />,
            ),
          )}
          {mine ? (
            <AppText variant="caption" color="textSecondary">
              {t('media.sound.holdHint')}
            </AppText>
          ) : null}
        </Appear>
      ) : null}
      {SOUND_IDS.map((sound) =>
        row(sound, t(`media.sound.${sound}`), sound, <SoundButton sound={sound} />),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  sound: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
