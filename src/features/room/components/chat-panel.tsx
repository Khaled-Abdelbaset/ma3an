import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { SoundItem } from '../media/logic';
import { SoundPicker } from '../sounds/components/sound-picker';
import { Appear } from './smooth';
import { StickerTray } from './sticker-tray';

type Tab = 'stickers' | 'sounds';

/** Under the message bar: stickers and our little sounds, one tab each. */
export function ChatPanel({
  spaceId,
  userId,
  onSticker,
  onSound,
  onClose,
}: {
  spaceId: string;
  userId: string;
  onSticker: (stickerId: string) => void;
  onSound: (sound: SoundItem) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('stickers');

  // The sticker tray handles back itself; this covers the sounds.
  useFocusEffect(
    useCallback(() => {
      if (tab !== 'sounds') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => sub.remove();
    }, [tab, onClose]),
  );

  return (
    <View style={styles.panel}>
      <View style={styles.tabs}>
        <SegmentedControl<Tab>
          accessibilityLabel={t('panel.tabs')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'stickers', label: t('panel.stickers') },
            { value: 'sounds', label: t('panel.sounds') },
          ]}
        />
      </View>
      <Appear key={tab}>
        {tab === 'stickers' ? (
          <StickerTray userId={userId} onSend={onSticker} onClose={onClose} />
        ) : (
          <ScrollView
            style={styles.sounds}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <SoundPicker
              spaceId={spaceId}
              onSend={onSound}
              onMake={() => router.push(`/spaces/${spaceId}/room-sound` as Href)}
            />
          </ScrollView>
        )}
      </Appear>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  tabs: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  sounds: { height: 264 },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
});
