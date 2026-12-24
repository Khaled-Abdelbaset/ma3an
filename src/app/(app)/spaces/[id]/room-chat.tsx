import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Banner,
  Button,
  Dialog,
  EmptyState,
  IconButton,
  OfflineBanner,
  Skeleton,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { PingButton } from '@/features/pings/components/ping-button';
import { ReactionChips } from '@/features/reactions/components/reaction-chips';
import { NO_REACTIONS } from '@/features/reactions/logic';
import { useReactions } from '@/features/reactions/use-reactions';
import { setOpenRoom } from '@/features/room/active-room';
import { ChatMore } from '@/features/room/components/chat-more';
import { Composer } from '@/features/room/components/composer';
import { MessageActions } from '@/features/room/components/message-actions';
import { MessageBubble } from '@/features/room/components/message-bubble';
import { StickerTray } from '@/features/room/components/sticker-tray';
import { dayLabel } from '@/features/room/day-label';
import { PartnerPresence } from '@/features/room/presence/components/partner-presence';
import { usePresence } from '@/features/room/presence/use-presence';
import { AttachButton } from '@/features/room/media/components/attach-button';
import { StorageWarning } from '@/features/room/media/components/storage-warning';
import { PinnedBar } from '@/features/room/reply/components/pinned-bar';
import { QuotePreview } from '@/features/room/reply/components/quote-preview';
import { SwipeToReply } from '@/features/room/reply/components/swipe-to-reply';
import { useQuotes } from '@/features/room/reply/use-reply-data';
import { StickerSpace } from '@/features/room/stickers/space-context';
import type { ThreadItem } from '@/features/room/logic';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useRoom } from '@/features/room/use-room';
import { RoomMood } from '@/features/status/components/room-mood';
import { SecretLayer } from '@/features/secret/components/secret-layer';
import { StatusCircles } from '@/features/status/components/status-circles';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/** True while this screen is the one on top and the app is in front: the chat is being seen. */
function useBeingSeen(spaceId: string): boolean {
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      // No banner for a message of the chat that is open.
      setOpenRoom(spaceId);
      return () => {
        setFocused(false);
        setOpenRoom(null);
      };
    }, [spaceId]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setAppActive(next === 'active'));
    return () => sub.remove();
  }, []);
  return focused && appActive;
}

function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** Placeholder bubbles where the chat will be, newest at the bottom. */
function RoomSkeleton() {
  return (
    <View style={styles.skeleton}>
      {([180, 120, 220, 90, 160] as const).map((width, index) => (
        <Skeleton
          key={width}
          width={width}
          height={44}
          radius={Radius.lg}
          style={index % 2 === 0 ? styles.start : styles.end}
        />
      ))}
    </View>
  );
}

/** The secret messages' reader and writing sheet (MA3-11) sit around the chat. */
export default function RoomChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SecretLayer spaceId={id}>
      <RoomChatScreen />
    </SecretLayer>
  );
}

/** MA3-179: the Room's chat, messages and stickers. The Room home is the board (room.tsx). */
function RoomChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RoomMood spaceId={id}>
      <RoomChat id={id} />
    </RoomMood>
  );
}

/** Drawn under the mood's colours, so everything here and below reads them from the theme. */
function RoomChat({ id }: { id: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { userId, space, partnerId, partnerName, partnerAvatar, alone } = useCoupleRoom(id);
  const seen = useBeingSeen(id);
  const room = useRoom(id, partnerId, seen);
  const reactions = useReactions(id);
  const theirNewest = room.thread.find((item) => item.type === 'message' && !item.mine)?.key;
  const presence = usePresence(id, userId, partnerId, seen, theirNewest ?? null);
  const list = useRef<FlatList<ThreadItem>>(null);
  /** The message whose delete and unsend choices are open. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [stickersOpen, setStickersOpen] = useState(false);
  const closeStickers = useCallback(() => setStickersOpen(false), []);
  const quotes = useQuotes(id, room.messages);
  /** The message being answered. Dropped if it is unsent or deleted meanwhile. */
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const found = replyingId ? quotes.get(replyingId) : undefined;
  const replying = found && !found.deleted_at ? found : undefined;
  const authorOf = (senderId: string | undefined) =>
    senderId === userId ? t('reply.you') : partnerName;

  function send(text: string) {
    room.send(text, replying?.id);
    setReplyingId(null);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  function sendSticker(stickerId: string) {
    room.sendSticker(stickerId, replying?.id);
    setReplyingId(null);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  // The panel takes the keyboard's place.
  function toggleStickers() {
    if (!stickersOpen) Keyboard.dismiss();
    setStickersOpen(!stickersOpen);
  }

  const renderItem = ({ item }: { item: ThreadItem }) =>
    item.type === 'day' ? (
      <AppText variant="caption" color="textSecondary" style={styles.day}>
        {dayLabel(item.day)}
      </AppText>
    ) : (
      <SwipeToReply messageId={item.deleted ? null : item.id} onReply={setReplyingId}>
        {item.replyTo ? (
          <View style={item.mine ? styles.end : styles.start}>
            <QuotePreview
              message={quotes.get(item.replyTo)}
              author={authorOf(quotes.get(item.replyTo)?.sender_id)}
            />
          </View>
        ) : null}
        <MessageBubble
          item={item}
          partnerName={partnerName}
          onRetry={room.retry}
          onDiscard={room.discard}
          onLongPress={setChosen}
        />
        {item.id ? (
          <View style={item.mine ? styles.end : styles.start}>
            <ReactionChips
              reactions={reactions.of({ type: 'message', id: item.id })}
              partnerName={partnerName}
              onRemove={(emoji) =>
                reactions.toggle({ type: 'message', id: item.id as string }, emoji)
              }
            />
          </View>
        ) : null}
      </SwipeToReply>
    );

  return (
    <StickerSpace.Provider value={id}>
      {/* No background here: RoomMood paints it, so a change of mood can fade. */}
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + Spacing.two, borderColor: theme.border },
          ]}
        >
          <IconButton
            icon="arrow-left"
            size={24}
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
          />
          <StatusCircles
            compact
            spaceId={space?.type === 'couple' ? id : null}
            partnerId={partnerId}
            partnerName={partnerName}
            style={styles.flex}
            reactions={reactions}
          >
            {partnerId ? <Avatar name={partnerName} uri={partnerAvatar} size={32} /> : null}
            <AppText variant="heading" accessibilityRole="header" numberOfLines={1}>
              {partnerId ? partnerName : t('room.title')}
            </AppText>
          </StatusCircles>
          {partnerId ? <PingButton spaceId={id} partnerName={partnerName} /> : null}
          <ChatMore spaceId={id} />
        </View>

        <View style={styles.body}>
          <OfflineBanner />
          {alone ? null : <StorageWarning spaceId={id} />}
          <PinnedBar spaceId={id} onOpen={() => router.push(`/spaces/${id}/room-pins` as Href)} />
          {alone && room.thread.length > 0 ? (
            <Banner tone="warning" message={t('room.err.noPartner')} />
          ) : null}
          {room.loading ? (
            <RoomSkeleton />
          ) : !room.loaded && room.thread.length === 0 ? (
            <View style={styles.center}>
              <EmptyState
                icon="cloud-off-outline"
                title={t('room.loadFailed')}
                message={room.error ?? undefined}
                actionLabel={t('common.retry')}
                onAction={room.reload}
              />
            </View>
          ) : room.thread.length === 0 ? (
            <View style={styles.center}>
              {alone ? (
                <EmptyState
                  icon="heart-outline"
                  title={t('room.noPartnerTitle')}
                  message={t('room.noPartnerMessage')}
                  actionLabel={t('spaceR12.invitePartner')}
                  onAction={() => router.push(`/spaces/${id}/invite`)}
                />
              ) : (
                <EmptyState
                  icon="chat-outline"
                  title={t('room.emptyTitle')}
                  message={t('room.emptyMessage')}
                />
              )}
            </View>
          ) : (
            <FlatList
              ref={list}
              inverted
              data={room.thread}
              keyExtractor={(item) => item.key}
              renderItem={renderItem}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              onEndReached={room.loadOlder}
              onEndReachedThreshold={0.4}
              // Keeps the place when a message arrives while older ones are being read.
              maintainVisibleContentPosition={{
                minIndexForVisible: 0,
                autoscrollToTopThreshold: 60,
              }}
              ListFooterComponent={
                room.olderFailed ? (
                  <Button
                    title={t('common.retry')}
                    variant="ghost"
                    size="md"
                    onPress={room.loadOlder}
                  />
                ) : room.loadingOlder ? (
                  <ActivityIndicator color={theme.primary} accessibilityLabel={t('room.loading')} />
                ) : undefined
              }
            />
          )}
        </View>

        <PartnerPresence state={presence.partner} name={partnerName} />

        <View
          style={[
            styles.composer,
            { paddingBottom: (keyboardOpen || stickersOpen ? 0 : insets.bottom) + Spacing.two },
          ]}
        >
          {replying ? (
            <QuotePreview
              message={replying}
              author={authorOf(replying.sender_id)}
              onCancel={() => setReplyingId(null)}
            />
          ) : null}
          <Composer
            onSend={send}
            onType={presence.typed}
            disabled={alone}
            stickersOpen={stickersOpen}
            onToggleStickers={toggleStickers}
            onFocus={closeStickers}
            onSchedule={(text) =>
              router.push(
                (text
                  ? { pathname: `/spaces/${id}/room-schedule`, params: { text } }
                  : `/spaces/${id}/room-scheduled`) as Href,
              )
            }
            leading={
              <AttachButton
                spaceId={id}
                disabled={alone}
                onPhoto={(photo) => {
                  room.sendPhoto(photo);
                  list.current?.scrollToOffset({ offset: 0, animated: false });
                }}
                onVoice={room.sendVoice}
                onSound={room.sendSound}
              />
            }
          />
        </View>
        {stickersOpen && !alone && userId ? (
          <View style={{ paddingBottom: insets.bottom }}>
            <StickerTray userId={userId} onSend={sendSticker} onClose={closeStickers} />
          </View>
        ) : null}
        <MessageActions
          onReply={setReplyingId}
          spaceId={id}
          messageId={chosen}
          onClose={() => setChosen(null)}
          reactions={chosen ? reactions.of({ type: 'message', id: chosen }) : NO_REACTIONS}
          onReact={(emoji) => {
            if (chosen) reactions.toggle({ type: 'message', id: chosen }, emoji);
          }}
        />
        <Dialog
          visible={reactions.error !== null}
          title={t('room.actionFailed')}
          message={reactions.error ?? undefined}
          actions={[{ label: t('room.ok'), onPress: reactions.clearError }]}
          onDismiss={reactions.clearError}
        />
      </KeyboardAvoidingView>
    </StickerSpace.Provider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center' },
  list: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  day: { alignSelf: 'center', paddingVertical: Spacing.two },
  composer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.snug,
    paddingTop: Spacing.two,
  },
  skeleton: { flex: 1, justifyContent: 'flex-end', gap: Spacing.two, padding: Spacing.three },
  start: { alignSelf: 'flex-start' },
  end: { alignSelf: 'flex-end' },
});
