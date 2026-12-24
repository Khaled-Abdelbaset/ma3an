import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { Dialog, IconButton } from '@/components/ui';
import { useTranslation } from '@/i18n';

/** MA3-11: the chat header's "more": search, and the month of moods. */
export function ChatMore({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  function go(screen: 'room-search' | 'room-moods') {
    setOpen(false);
    router.push(`/spaces/${spaceId}/${screen}` as Href);
  }

  return (
    <>
      <IconButton
        icon="dots-vertical"
        size={24}
        accessibilityLabel={t('chatMore.open')}
        onPress={() => setOpen(true)}
      />
      <Dialog
        visible={open}
        title={t('chatMore.title')}
        onDismiss={() => setOpen(false)}
        actions={[
          { label: t('search.title'), onPress: () => go('room-search') },
          { label: t('moods.title'), variant: 'secondary', onPress: () => go('room-moods') },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setOpen(false) },
        ]}
      />
    </>
  );
}
