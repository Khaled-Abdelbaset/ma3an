import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, View, type ViewInstance } from 'react-native';

import { DropdownMenu, IconButton } from '@/components/ui';
import { useTranslation } from '@/i18n';

/** MA3-11: the chat header's "more": search, the theme, the month of moods and the space used. */
export function ChatMore({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const button = useRef<ViewInstance>(null);
  const [top, setTop] = useState<number | null>(null);
  const go = (screen: 'room-search' | 'room-theme' | 'room-moods' | 'room-storage') =>
    router.push(`/spaces/${spaceId}/${screen}` as Href);

  function open() {
    Keyboard.dismiss();
    button.current?.measureInWindow((_x, y, _width, height) => setTop(y + height));
  }

  return (
    <>
      <View ref={button} collapsable={false}>
        <IconButton
          icon="dots-vertical"
          size={24}
          accessibilityLabel={t('chatMore.open')}
          onPress={open}
        />
      </View>
      <DropdownMenu
        visible={top !== null}
        top={top ?? 0}
        onClose={() => setTop(null)}
        items={[
          { icon: 'magnify', label: t('search.title'), onPress: () => go('room-search') },
          { icon: 'palette-outline', label: t('chatTheme.title'), onPress: () => go('room-theme') },
          { icon: 'emoticon-outline', label: t('moods.title'), onPress: () => go('room-moods') },
          {
            icon: 'chart-donut',
            label: t('media.menu.storage'),
            onPress: () => go('room-storage'),
          },
        ]}
      />
    </>
  );
}
