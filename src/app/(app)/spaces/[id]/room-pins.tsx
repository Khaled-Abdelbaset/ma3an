import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Dialog,
  EmptyState,
  IconButton,
  OfflineBanner,
  type DialogAction,
} from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { dayLabel } from '@/features/room/day-label';
import { useQuoteText } from '@/features/room/reply/components/quote-preview';
import { quoteOf } from '@/features/room/reply/logic';
import { setPendingJump } from '@/features/room/reply/pending-jump';
import { setPin } from '@/features/room/reply/pin';
import { usePins } from '@/features/room/reply/use-reply-data';
import type { Message } from '@/features/room/types';
import { ChatTint } from '@/features/room/theme/chat-tint';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatClockTime, toLocalDateString } from '@/lib/date';

function PinRow({
  message,
  author,
  onOpen,
  onCopy,
  onUnpin,
}: {
  message: Message;
  author: string;
  onOpen: () => void;
  onCopy: (text: string) => void;
  onUnpin: () => void;
}) {
  const { t } = useTranslation();
  const [menu, setMenu] = useState(false);
  const text = useQuoteText(quoteOf(message));
  const day = dayLabel(toLocalDateString(new Date(message.created_at)));
  const body = message.body;
  // Copy and Unpin wait behind a long press; a screen reader offers them by name too.
  const actions = [
    ...(body ? [{ name: 'copy', label: t('room.copy'), run: () => onCopy(body) }] : []),
    { name: 'unpin', label: t('reply.unpin'), run: onUnpin },
  ];
  const choices: DialogAction[] = [
    ...actions.map(({ label, run }): DialogAction => ({
      label,
      variant: 'secondary',
      onPress: () => {
        setMenu(false);
        run();
      },
    })),
    { label: t('common.cancel'), variant: 'ghost', onPress: () => setMenu(false) },
  ];
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('reply.jumpHint')}
        accessibilityActions={actions.map(({ name, label }) => ({ name, label }))}
        onAccessibilityAction={(e) =>
          actions.find((a) => a.name === e.nativeEvent.actionName)?.run()
        }
        onPress={onOpen}
        onLongPress={() => setMenu(true)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <AppText variant="caption" color="textSecondary">
          {`${author} · ${day} · ${formatClockTime(message.created_at)}`}
        </AppText>
        <AppText>{text}</AppText>
      </Pressable>
      {menu ? (
        <Dialog
          visible
          title={t('reply.pinnedTitle')}
          actions={choices}
          onDismiss={() => setMenu(false)}
        />
      ) : null}
    </>
  );
}

export default function RoomPinsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ChatTint spaceId={id}>
      <Pins id={id} />
    </ChatTint>
  );
}

/** MA3-11 (SM5): the pinned messages of the Room, newest pin first. Behind the Room's lock. */
function Pins({ id }: { id: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const { partnerName } = useCoupleRoom(id);
  const { pins, loading, error, reload } = usePins(id);
  const [failed, setFailed] = useState<string | null>(null);

  async function copy(text: string) {
    try {
      // expo-clipboard is a native module: absent in a build made before it was added.
      const Clipboard = await import('expo-clipboard');
      await Clipboard.setStringAsync(text);
    } catch {
      setFailed(t('room.err.copyFailed'));
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <IconButton
          icon="arrow-left"
          size={24}
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
        />
        <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
          {t('reply.pinnedTitle')}
        </AppText>
      </View>
      <View style={styles.body}>
        <OfflineBanner />
        {loading ? (
          <ActivityIndicator color={theme.primary} accessibilityLabel={t('room.loading')} />
        ) : error && pins.length === 0 ? (
          <EmptyState
            icon="cloud-off-outline"
            title={t('room.loadFailed')}
            message={error}
            actionLabel={t('common.retry')}
            onAction={reload}
          />
        ) : (
          <FlatList
            data={pins}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.three }]}
            ListEmptyComponent={
              <EmptyState
                icon="pin-outline"
                title={t('reply.noPinsTitle')}
                message={t('reply.noPinsMessage')}
              />
            }
            renderItem={({ item }) => (
              <PinRow
                message={item}
                author={item.sender_id === userId ? t('reply.you') : partnerName}
                onOpen={() => {
                  setPendingJump(id, item);
                  router.dismissTo(`/spaces/${id}/room-chat` as Href);
                }}
                onCopy={(text) => void copy(text)}
                onUnpin={() =>
                  void setPin({ client, userId, spaceId: id }, item, false).then(setFailed)
                }
              />
            )}
          />
        )}
      </View>
      <Dialog
        visible={failed !== null}
        title={t('room.actionFailed')}
        message={failed ?? undefined}
        actions={[{ label: t('room.ok'), onPress: () => setFailed(null) }]}
        onDismiss={() => setFailed(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
  },
  body: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  list: { padding: Spacing.three, gap: Spacing.two },
  row: { paddingVertical: Spacing.two, gap: Spacing.one },
  pressed: { opacity: 0.6 },
});
