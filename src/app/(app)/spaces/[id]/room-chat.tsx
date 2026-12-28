import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  useWindowDimensions,
  View,
  type FlatListProps,
  type ViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  Drawer,
  DropdownMenu,
  EmptyState,
  IconButton,
  OfflineBanner,
  Skeleton,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { KeyNotices } from '@/features/crypto/components/key-notices';
import { MoreReactionsSheet } from '@/features/reactions/components/more-reactions-sheet';
import { ReactionChips } from '@/features/reactions/components/reaction-chips';
import { ReactionsDrawer } from '@/features/reactions/components/reactions-drawer';
import { NO_REACTIONS, nextBurst, type Burst } from '@/features/reactions/logic';
import { useReactions } from '@/features/reactions/use-reactions';
import { setOpenRoom } from '@/features/room/active-room';
import { ChatMore } from '@/features/room/components/chat-more';
import { Composer, type ComposerHandle } from '@/features/room/components/composer';
import { FloatingDay, type FloatingDayHandle } from '@/features/room/components/floating-day';
import { MessageBubble } from '@/features/room/components/message-bubble';
import { ChatPanel } from '@/features/room/components/chat-panel';
import { PartnerHeader } from '@/features/room/components/partner-header';
import { dayLabel } from '@/features/room/day-label';
import { dayOfTop } from '@/features/room/floating-day';
import { PartnerPresence } from '@/features/room/presence/components/partner-presence';
import { usePresence } from '@/features/room/presence/use-presence';
import {
  ComposerSheets,
  type ComposerSheet,
} from '@/features/room/media/components/composer-sheets';
import { StorageWarning } from '@/features/room/media/components/storage-warning';
import { takePendingJump } from '@/features/room/reply/pending-jump';
import { PinnedBar } from '@/features/room/reply/components/pinned-bar';
import { QuotePreview } from '@/features/room/reply/components/quote-preview';
import { SwipeToReply } from '@/features/room/reply/components/swipe-to-reply';
import { useJump } from '@/features/room/reply/use-jump';
import { useQuotes } from '@/features/room/reply/use-reply-data';
import {
  ActionBar,
  useMoreItems,
  useSplitActions,
} from '@/features/room/selection/components/action-bar';
import { DeleteDialog } from '@/features/room/selection/components/delete-dialog';
import { EditComposer } from '@/features/room/selection/components/edit-composer';
import { MessageBurst } from '@/features/room/selection/components/message-burst';
import { FloatingReactions } from '@/features/room/selection/components/floating-reactions';
import { MessageInfo } from '@/features/room/selection/components/message-info';
import { SelectableRow } from '@/features/room/selection/components/selectable-row';
import { canReact } from '@/features/room/selection/logic';
import { useMessageActions } from '@/features/room/selection/use-message-actions';
import { StickerSpace } from '@/features/room/stickers/space-context';
import type { ThreadItem } from '@/features/room/logic';
import { useChatTint } from '@/features/room/theme/use-chat-theme';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useRoom } from '@/features/room/use-room';
import { RoomMood } from '@/features/status/components/room-mood';
import { useKeyboardOpen } from '@/hooks/use-keyboard-open';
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

type Viewable = Parameters<NonNullable<FlatListProps<ThreadItem>['onViewableItemsChanged']>>[0];

/** Time for the list to draw the unread line before asking whether it is on screen. */
const LINE_DRAW_MS = 150;

/** A row counts as in sight as soon as any of it is. Must keep its identity for the list. */
const VIEWABILITY = { itemVisiblePercentThreshold: 1 };

/** The height the drawer under the message bar opens at, and how much chat its tallest leaves. */
const DRAWER_LOW = 380;
const DRAWER_LOW_SHARE = 0.48;
const CHAT_PEEK = 64;

/** MA3-179: the Room's chat, messages and stickers. The Room home is the board (room.tsx). */
export default function RoomChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useChatTint(id);
  return (
    <RoomMood spaceId={id} theme={theme}>
      <RoomChat id={id} />
    </RoomMood>
  );
}

/** Drawn under the theme's or the mood's colours, so everything here and below reads them from the theme. */
function RoomChat({ id }: { id: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { userId, space, partnerId, partnerName, partnerAvatar, myName, myAvatar, alone } =
    useCoupleRoom(id);
  const seen = useBeingSeen(id);
  const room = useRoom(id, partnerId, seen);
  const reactions = useReactions(id);
  const theirNewest = room.thread.find((item) => item.type === 'message' && !item.mine)?.key;
  const presence = usePresence(id, theirNewest ?? null);
  const list = useRef<FlatList<ThreadItem>>(null);
  const floatingDay = useRef<FloatingDayHandle>(null);
  /** The keys of the rows on screen. */
  const inSight = useRef(new Set<string>());
  // The list refuses a new one of these while it is on screen.
  const seeDay = useCallback(({ viewableItems }: Viewable) => {
    inSight.current = new Set(viewableItems.map((row) => row.key));
    floatingDay.current?.see(dayOfTop(viewableItems));
  }, []);
  const [stickersOpen, setStickersOpen] = useState(false);
  const composer = useRef<ComposerHandle>(null);
  /** The height above the keyboard, and what the message bar takes of it. */
  const [area, setArea] = useState(0);
  const [composerHeight, setComposerHeight] = useState(0);
  const { height: windowHeight } = useWindowDimensions();
  const [sheet, setSheet] = useState<ComposerSheet | null>(null);
  /** The emoji floating up after a reaction is picked, and the message it was picked for. */
  const [burst, setBurst] = useState<(Burst & { messageId: string }) | null>(null);
  const endBurst = useCallback(() => setBurst(null), [setBurst]);
  /** The reaction chips of that message: the burst starts there. */
  const chipRef = useRef<ViewInstance>(null);
  const toNewest = () => list.current?.scrollToOffset({ offset: 0, animated: false });
  const closeStickers = useCallback(() => setStickersOpen(false), []);
  /** Tapping the words closed the panel: it keeps its place until the keyboard is there. */
  const [keyboardComing, setKeyboardComing] = useState(false);
  const stopWaiting = useCallback(() => setKeyboardComing(false), []);
  if (keyboardComing && keyboardOpen) setKeyboardComing(false);
  const quotes = useQuotes(id, room.messages);
  const jump = useJump({ list, thread: room.thread, reach: room.reach });
  const { jumpTo, openAt } = jump;
  // With many unread messages the chat opens at the line. Not once I have scrolled myself.
  const scrolled = useRef(false);
  const lineAt = room.thread.findIndex((item) => item.type === 'unread');
  const hasLine = lineAt >= 0;
  const lineIndex = useRef(lineAt);
  useEffect(() => {
    lineIndex.current = lineAt;
  }, [lineAt]);
  useEffect(() => {
    if (!hasLine) return;
    const timer = setTimeout(() => {
      if (!scrolled.current && !inSight.current.has('unread')) openAt(lineIndex.current);
    }, LINE_DRAW_MS);
    return () => clearTimeout(timer);
  }, [hasLine, openAt]);
  // Back from the pinned list with one chosen.
  useFocusEffect(
    useCallback(() => {
      const pin = takePendingJump(id);
      if (pin) void jumpTo(pin.id, pin);
    }, [id, jumpTo]),
  );
  /** The message being answered. Dropped if it is unsent or deleted meanwhile. */
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [focusAsk, setFocusAsk] = useState(0);
  const startReply = useCallback((messageId: string | null) => {
    setReplyingId(messageId);
    if (messageId) setFocusAsk((n) => n + 1);
  }, []);
  const found = replyingId ? quotes.get(replyingId) : undefined;
  const replying = found && !found.deleted_at ? found : undefined;
  const authorOf = (senderId: string | undefined) =>
    senderId === userId ? t('reply.you') : partnerName;
  const { areaRef, rowRef, ...acts } = useMessageActions({
    spaceId: id,
    userId: userId ?? '',
    messages: room.messages,
    onReply: startReply,
  });
  const { selection, editing } = acts;
  const selected = selection.message;
  const { shown, more } = useSplitActions(acts.actions);
  /** The selection whose "more" menu is open: moving or ending it closes the menu. */
  const [moreFor, setMoreFor] = useState<number | null>(null);
  const moreOpen = !!selected && moreFor === selection.at;
  const selectedStarred = !!selected && acts.starredIds.has(selected.id);
  const moreItems = useMoreItems(more, !!selected?.pinned_at, selectedStarred, acts.run);
  const [headerHeight, setHeaderHeight] = useState(0);
  /** The message the "More reactions" sheet is open for. */
  const [reactingTo, setReactingTo] = useState<string | null>(null);
  /** The message whose reactions drawer is open. */
  const [reactionsOf, setReactionsOf] = useState<string | null>(null);
  const infoRow = room.thread.find((item) => item.type === 'message' && item.id === acts.info?.id);

  // Typing a new message ends the selection, and closes the stickers as before.
  function composerFocused() {
    selection.clear();
    if (stickersOpen) setKeyboardComing(true);
    closeStickers();
  }

  function send(text: string) {
    selection.clear();
    room.send(text, replying?.id);
    setReplyingId(null);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  function sendSticker(stickerId: string) {
    selection.clear();
    room.sendSticker(stickerId, replying?.id);
    setReplyingId(null);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  // What the drawer may grow to: the chat gives way, the header and the message bar stay.
  const drawerInset = keyboardOpen ? 0 : insets.bottom;
  const drawerLow = Math.min(DRAWER_LOW, Math.round(windowHeight * DRAWER_LOW_SHARE));
  // With the keyboard up for a search, the drawer takes all there is.
  const drawerHigh = area
    ? area - headerHeight - composerHeight - drawerInset - (keyboardOpen ? 0 : CHAT_PEEK)
    : drawerLow;

  // The panel takes the keyboard's place. Giving it back is the message field taking focus.
  function openStickers() {
    Keyboard.dismiss();
    setStickersOpen(true);
  }

  function react(messageId: string, emoji: string) {
    const target = { type: 'message', id: messageId } as const;
    const { mine } = reactions.of(target);
    reactions.toggle(target, emoji);
    setBurst((current) => {
      const next = nextBurst(current, mine, emoji);
      // Taking a reaction back keeps the burst there was, on the message it was for.
      return next === current || !next ? current : { ...next, messageId };
    });
  }

  const problemText = {
    deleted: ['reply.jumpDeletedTitle', 'reply.jumpDeleted'],
    gone: ['reply.jumpGoneTitle', 'reply.jumpGone'],
    failed: ['reply.jumpFailedTitle', 'reply.jumpFailed'],
  } as const;

  const renderItem = ({ item }: { item: ThreadItem }) =>
    item.type === 'day' ? (
      <AppText variant="caption" color="textSecondary" style={styles.day}>
        {dayLabel(item.day)}
      </AppText>
    ) : item.type === 'unread' ? (
      <View style={[styles.unread, { backgroundColor: theme.surface }]}>
        <AppText variant="caption" color="textSecondary">
          {t('room.unreadLine', { count: item.count })}
        </AppText>
      </View>
    ) : (
      <View style={item.replyTo ? styles.replyGroup : null}>
        <SelectableRow
          messageId={item.id}
          selectedId={selected?.id ?? null}
          flashed={item.id !== null && item.id === jump.flashed}
          rowRef={rowRef}
          onSelect={selection.select}
          onClear={selection.clear}
        >
          <SwipeToReply messageId={item.deleted ? null : item.id} onReply={acts.reply}>
            {item.replyTo ? (
              <View style={item.mine ? styles.quoteMine : styles.quoteTheirs}>
                <QuotePreview
                  message={quotes.get(item.replyTo)}
                  author={authorOf(quotes.get(item.replyTo)?.sender_id)}
                  onPress={() =>
                    void jump.jumpTo(item.replyTo as string, quotes.get(item.replyTo as string))
                  }
                />
              </View>
            ) : null}
            <MessageBubble
              item={item}
              partnerName={partnerName}
              starred={item.id !== null && acts.starredIds.has(item.id)}
              onRetry={room.retry}
              onDiscard={room.discard}
              onLongPress={selection.select}
            />
            {item.id ? (
              <View
                ref={burst?.messageId === item.id ? chipRef : undefined}
                collapsable={false}
                style={item.mine ? styles.end : styles.start}
              >
                <ReactionChips
                  reactions={reactions.of({ type: 'message', id: item.id })}
                  partnerName={partnerName}
                  onOpen={() => {
                    Keyboard.dismiss();
                    setReactionsOf(item.id);
                  }}
                />
              </View>
            ) : null}
          </SwipeToReply>
        </SelectableRow>
      </View>
    );

  return (
    <StickerSpace.Provider value={id}>
      {/* No background here: RoomMood paints it, so a change of mood can fade. */}
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.flex} onLayout={(e) => setArea(e.nativeEvent.layout.height)}>
          <View onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
            <View
              importantForAccessibility={selected ? 'no-hide-descendants' : 'auto'}
              accessibilityElementsHidden={!!selected}
              style={[styles.header, { paddingTop: insets.top + Spacing.two }]}
            >
              <IconButton
                icon="arrow-left"
                size={24}
                accessibilityLabel={t('common.back')}
                onPress={() => router.back()}
              />
              <PartnerHeader
                spaceId={space?.type === 'couple' ? id : null}
                partnerId={partnerId}
                partnerName={partnerName}
                partnerAvatar={partnerAvatar}
                reactions={reactions}
                onOpen={() => router.push(`/spaces/${id}/room-partner` as Href)}
              />
              <ChatMore spaceId={id} />
            </View>
            {selected ? (
              <ActionBar
                shown={shown}
                hasMore={more.length > 0}
                pinned={selected.pinned_at !== null}
                starred={selectedStarred}
                onAction={acts.run}
                onMore={() => setMoreFor(moreOpen ? null : selection.at)}
                onClose={selection.clear}
              />
            ) : null}
          </View>

          <View style={styles.body}>
            <OfflineBanner />
            {partnerId ? (
              <KeyNotices spaceId={id} partnerId={partnerId} partnerName={partnerName} />
            ) : null}
            {alone ? null : <StorageWarning spaceId={id} />}
            <PinnedBar
              spaceId={id}
              onJump={(pin) => void jumpTo(pin.id, pin)}
              onOpen={() => router.push(`/spaces/${id}/room-pins` as Href)}
            />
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
              <View
                ref={areaRef}
                collapsable={false}
                style={styles.flex}
                onLayout={selection.measure}
                // A tap that no message took: empty space ends the selection.
                onStartShouldSetResponder={() => !!selected}
                onResponderRelease={selection.clear}
              >
                <FlatList
                  ref={list}
                  inverted
                  data={room.thread}
                  keyExtractor={(item) => item.key}
                  renderItem={renderItem}
                  contentContainerStyle={styles.list}
                  keyboardShouldPersistTaps="handled"
                  // The reactions follow the selected message: away while it moves.
                  onScrollBeginDrag={() => {
                    scrolled.current = true;
                    selection.hide();
                    floatingDay.current?.scrolling();
                  }}
                  onScrollEndDrag={() => {
                    selection.measure();
                    floatingDay.current?.rest();
                  }}
                  onMomentumScrollBegin={() => {
                    selection.hide();
                    floatingDay.current?.sliding();
                  }}
                  onMomentumScrollEnd={() => {
                    selection.measure();
                    floatingDay.current?.rest();
                  }}
                  onViewableItemsChanged={seeDay}
                  viewabilityConfig={VIEWABILITY}
                  onContentSizeChange={selection.measure}
                  onScrollToIndexFailed={jump.onScrollToIndexFailed}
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
                      <ActivityIndicator
                        color={theme.primary}
                        accessibilityLabel={t('room.loading')}
                      />
                    ) : undefined
                  }
                />
                <FloatingDay ref={floatingDay} />
                {selected && selection.spot && canReact(selected) ? (
                  <FloatingReactions
                    key={selected.id}
                    spot={selection.spot}
                    own={selected.sender_id === userId}
                    mine={reactions.of({ type: 'message', id: selected.id }).mine}
                    onPick={(emoji) => {
                      selection.clear();
                      react(selected.id, emoji);
                    }}
                    onMore={() => {
                      setReactingTo(selected.id);
                      selection.clear();
                    }}
                  />
                ) : null}
                {burst ? (
                  <MessageBurst
                    key={burst.id}
                    burst={burst}
                    chipRef={chipRef}
                    areaRef={areaRef}
                    onDone={endBurst}
                  />
                ) : null}
                {jump.busy ? (
                  <ActivityIndicator
                    color={theme.primary}
                    accessibilityLabel={t('room.loading')}
                    style={styles.seeking}
                  />
                ) : null}
              </View>
            )}
          </View>

          <PartnerPresence state={presence.partner} name={partnerName} />

          <View
            style={styles.composer}
            onLayout={(e) => setComposerHeight(e.nativeEvent.layout.height)}
          >
            {editing ? (
              <EditComposer
                key={editing.id}
                original={editing.body ?? ''}
                onSave={acts.saveEdit}
                onClose={acts.stopEditing}
              />
            ) : null}
            <View style={editing ? styles.hidden : null}>
              {replying ? (
                <QuotePreview
                  message={replying}
                  author={authorOf(replying.sender_id)}
                  onCancel={() => setReplyingId(null)}
                />
              ) : null}
              <Composer
                ref={composer}
                onSend={send}
                onType={presence.typed}
                onRecording={presence.recording}
                disabled={alone}
                stickersOpen={stickersOpen}
                onOpenStickers={openStickers}
                onFocus={composerFocused}
                focusAsk={focusAsk}
                onCamera={() => {
                  Keyboard.dismiss();
                  setSheet('camera');
                }}
                onVoice={(voice) => {
                  room.sendVoice(voice);
                  toNewest();
                }}
              />
            </View>
          </View>
          <Drawer
            open={stickersOpen && !editing && !alone && !!userId}
            low={drawerLow}
            high={Math.max(0, drawerHigh)}
            inset={drawerInset}
            rest={drawerInset}
            keyboardOpen={keyboardOpen}
            keyboardComing={keyboardComing}
            onKeyboardLate={stopWaiting}
            onClose={closeStickers}
            color={theme.surface}
          >
            <ChatPanel
              spaceId={id}
              userId={userId ?? ''}
              onEmoji={(emoji) => composer.current?.insert(emoji)}
              onBackspace={() => composer.current?.backspace()}
              onSticker={sendSticker}
              onSound={(sound) => {
                room.sendSound(sound);
                toNewest();
              }}
              onClose={closeStickers}
            />
          </Drawer>
          <ComposerSheets
            sheet={sheet}
            onClose={() => setSheet(null)}
            onPhoto={(photo) => {
              room.sendPhoto(photo);
              toNewest();
            }}
          />
          <DropdownMenu
            visible={moreOpen}
            top={headerHeight}
            items={moreItems}
            onClose={() => setMoreFor(null)}
          />
          <ReactionsDrawer
            visible={reactionsOf !== null}
            reactions={
              reactionsOf ? reactions.of({ type: 'message', id: reactionsOf }) : NO_REACTIONS
            }
            me={{ name: myName, avatar: myAvatar }}
            partner={{ name: partnerName, avatar: partnerAvatar }}
            onRemove={(emoji) => {
              if (!reactionsOf) return;
              const target = { type: 'message', id: reactionsOf } as const;
              // Closed for good when mine was the only one, so a later one does not open it.
              if (!reactions.of(target).theirs) setReactionsOf(null);
              reactions.toggle(target, emoji);
            }}
            onAdd={() => {
              setReactingTo(reactionsOf);
              setReactionsOf(null);
            }}
            onClose={() => setReactionsOf(null)}
          />
          <MoreReactionsSheet
            visible={reactingTo !== null}
            userId={userId ?? ''}
            mine={reactingTo ? reactions.of({ type: 'message', id: reactingTo }).mine : null}
            onPick={(emoji) => {
              if (reactingTo) react(reactingTo, emoji);
              setReactingTo(null);
            }}
            onClose={() => setReactingTo(null)}
          />
          <DeleteDialog
            visible={acts.deleting !== null}
            everyone={acts.deleting?.everyone ?? false}
            onEveryone={acts.deleteForEveryone}
            onForMe={acts.deleteForMe}
            onClose={acts.closeDelete}
          />
          <MessageInfo
            message={acts.info}
            tick={infoRow?.type === 'message' ? infoRow.tick : null}
            partnerName={partnerName}
            onClose={acts.closeInfo}
          />
          <Dialog
            visible={jump.problem !== null}
            title={jump.problem ? t(problemText[jump.problem][0]) : ''}
            message={jump.problem ? t(problemText[jump.problem][1]) : undefined}
            actions={[{ label: t('room.ok'), onPress: jump.clearProblem }]}
            onDismiss={jump.clearProblem}
          />
          <Dialog
            visible={acts.error !== null}
            title={t('room.actionFailed')}
            message={acts.error ?? undefined}
            actions={[{ label: t('room.ok'), onPress: acts.clearError }]}
            onDismiss={acts.clearError}
          />
          <Dialog
            visible={reactions.error !== null}
            title={t('room.actionFailed')}
            message={reactions.error ?? undefined}
            actions={[{ label: t('room.ok'), onPress: reactions.clearError }]}
            onDismiss={reactions.clearError}
          />
        </View>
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
  },
  body: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    // A tall drawer squeezes it below what the pinned bar and banners need.
    overflow: 'hidden',
  },
  center: { flex: 1, justifyContent: 'center' },
  list: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  day: { alignSelf: 'center', paddingVertical: Spacing.two },
  // Across the chat, past the list's side padding.
  unread: {
    alignItems: 'center',
    marginHorizontal: -Spacing.three,
    marginVertical: Spacing.two,
    paddingVertical: Spacing.one,
  },
  composer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.snug,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  skeleton: { flex: 1, justifyContent: 'flex-end', gap: Spacing.two, padding: Spacing.three },
  start: { alignSelf: 'flex-start' },
  end: { alignSelf: 'flex-end' },
  hidden: { display: 'none' },
  replyGroup: { marginVertical: Spacing.two },
  // Full width, so the quote's own width is measured against the chat.
  quoteMine: { alignItems: 'flex-end' },
  quoteTheirs: { alignItems: 'flex-start' },
  // Over the chat while older pages are fetched for a tapped quote.
  seeking: { position: 'absolute', top: Spacing.two, alignSelf: 'center' },
});
