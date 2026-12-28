import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, View } from 'react-native';

import { useDrawer, useDrawerScroll } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { EmojiBrowser } from '@/features/reactions/components/emoji-browser';

import type { SoundItem } from '../media/logic';
import { SoundPicker } from '../sounds/components/sound-picker';
import { PanelSearch } from './panel-search';
import { PanelTopBar, type PanelTab } from './panel-top-bar';
import { Appear } from './smooth';
import { StickerTray } from './sticker-tray';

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
  const [tab, setTab] = useState<PanelTab>('stickers');
  /** What is searched for; null when not searching. */
  const [query, setQuery] = useState<string | null>(null);
  const searching = query !== null;
  const { expand } = useDrawer();

  function search(next: string | null) {
    if (next === null) Keyboard.dismiss();
    else expand();
    setQuery(next);
  }

  // Back leaves the search first. The sticker tray handles back itself; this covers the rest.
  useFocusEffect(
    useCallback(() => {
      if (!searching && tab === 'stickers') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (searching) {
          Keyboard.dismiss();
          setQuery(null);
        } else onClose();
        return true;
      });
      return () => sub.remove();
    }, [searching, tab, onClose]),
  );

  return (
    <View style={styles.panel}>
      <PanelTopBar
        tab={tab}
        onTab={setTab}
        query={query}
        onQuery={search}
        onBackspace={onBackspace}
      />
      <Appear key={searching ? 'search' : tab} style={styles.fill}>
        {query !== null ? (
          <PanelSearch
            spaceId={spaceId}
            userId={userId}
            query={query}
            onEmoji={onEmoji}
            onSticker={(id) => {
              // The keyboard hides the chat, so leave the search to show what was sent.
              search(null);
              onSticker(id);
            }}
          />
        ) : tab === 'emoji' ? (
          <EmojiBrowser userId={userId} onPick={onEmoji} />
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
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
});
