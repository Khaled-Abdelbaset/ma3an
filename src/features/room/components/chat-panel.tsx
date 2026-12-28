import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';

import { IconButton, SegmentedControl, useDrawer, useDrawerScroll } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { EmojiBrowser } from '@/features/reactions/components/emoji-browser';
import { useTranslation } from '@/i18n';

import type { SoundItem } from '../media/logic';
import { SoundPicker } from '../sounds/components/sound-picker';
import { Appear } from './smooth';
import { StickerTray } from './sticker-tray';

type Tab = 'emoji' | 'stickers' | 'sounds';

/** In the drawer under the message bar: emojis to type, stickers and our little sounds. */
export function ChatPanel({
  spaceId,
  userId,
  onEmoji,
  onBackspace,
  onSticker,
  onSound,
  onClose,
}: {
  spaceId: string;
  userId: string;
  onEmoji: (emoji: string) => void;
  onBackspace: () => void;
  onSticker: (stickerId: string) => void;
  onSound: (sound: SoundItem) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('stickers');
  const { searching } = useDrawer();

  // The sticker tray handles back itself; this covers the other two.
  useFocusEffect(
    useCallback(() => {
      if (tab === 'stickers') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => sub.remove();
    }, [tab, onClose]),
  );

  return (
    <View style={styles.panel}>
      {searching ? null : (
        <View style={styles.tabs}>
          <SegmentedControl<Tab>
            accessibilityLabel={t('panel.tabs')}
            value={tab}
            onChange={setTab}
            iconOnly
            options={[
              { value: 'emoji', label: t('panel.emoji'), icon: 'emoticon-happy-outline' },
              { value: 'stickers', label: t('panel.stickers'), icon: 'sticker-emoji' },
              { value: 'sounds', label: t('panel.sounds'), icon: 'music-note' },
            ]}
          />
        </View>
      )}
      <Appear key={tab} style={styles.fill}>
        {tab === 'emoji' ? (
          <EmojiBrowser
            userId={userId}
            onPick={onEmoji}
            trailing={
              <IconButton
                icon="backspace-outline"
                size={22}
                accessibilityLabel={t('panel.backspace')}
                onPress={onBackspace}
              />
            }
          />
        ) : tab === 'stickers' ? (
          <StickerTray userId={userId} onSend={onSticker} onClose={onClose} />
        ) : (
          <Sounds spaceId={spaceId} onSound={onSound} />
        )}
      </Appear>
    </View>
  );
}

function Sounds({ spaceId, onSound }: { spaceId: string; onSound: (sound: SoundItem) => void }) {
  const router = useRouter();
  const scroll = useDrawerScroll('sounds');
  return (
    <ScrollView
      {...scroll}
      style={styles.fill}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <SoundPicker
        spaceId={spaceId}
        onSend={onSound}
        onMake={() => router.push(`/spaces/${spaceId}/room-sound` as Href)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  fill: { flex: 1 },
  tabs: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
});
