import {
  useFocusEffect,
  useIsFocused,
  useLocalSearchParams,
  useNavigation,
  useRouter,
  type Href,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Dialog, OfflineBanner } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { TodayDatePill } from '@/features/dates/components/today-date-pill';
import { PingButton } from '@/features/pings/components/ping-button';
import { BoardCanvas, type Brush } from '@/features/room/board/components/board-canvas';
import { NightSky } from '@/features/room/board/components/night-sky';
import { RoomHeader } from '@/features/room/board/components/room-header';
import { MessagesPill, NudgeButton, UsPill } from '@/features/room/board/components/side-pills';
import { ToolBar } from '@/features/room/board/components/tool-bar';
import { EraserPanel, PenPanel } from '@/features/room/board/components/tool-panel';
import type { Pen } from '@/features/room/board/logic';
import { BOARD, PEN_COLORS, toRgb } from '@/features/room/board/palette';
import { useBoard } from '@/features/room/board/use-board';
import { useSavedColors } from '@/features/room/board/use-saved-colors';
import { useRoomUnread } from '@/features/room/menu/use-room-unread';
import { roomTitle } from '@/features/room/my-room';
import { RoomNameSheet } from '@/features/room/name/room-name-sheet';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useMyRoom } from '@/features/room/use-my-room';
import { showSecretsOf } from '@/features/room/active-room';
import { SecretPopup } from '@/features/secret/components/secret-popup';
import { useTranslation } from '@/i18n';

/** MA3-322: the Room home, a dark board the couple draw on together. Drawing notifies nobody. */
export default function RoomScreen() {
  // `secret` comes with the push of a secret message: that one opens over the board. It is part
  // of the route, so it waits behind the date lock, and closing it clears it, so coming back to
  // this screen does not open it again.
  const { id, secret } = useLocalSearchParams<{ id: string; secret?: string }>();
  const navigation = useNavigation();
  const closeSecret = useCallback(
    () => navigation.setParams({ secret: undefined } as never),
    [navigation],
  );
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { space, partnerId, partnerName, myName, roomName, alone } = useCoupleRoom(id);
  const board = useBoard(id, partnerId);
  const saved = useSavedColors(board.userId);
  const unread = useRoomUnread(id);
  const [naming, setNaming] = useState(false);
  const [topHeight, setTopHeight] = useState(0);
  // The Secret icon's dot says it here: no banner over the drawing.
  useFocusEffect(useCallback(() => showSecretsOf(id), [id]));
  // The other one may have renamed the Room meanwhile.
  const { refetch: refetchRoom } = useMyRoom();
  useFocusEffect(
    useCallback(() => {
      void refetchRoom();
    }, [refetchRoom]),
  );
  const go = (place: string) =>
    router.push(
      // With something new there, the pill leads to it: Received, the newest one opened.
      place === 'room-scheduled' && unread.scheduled
        ? ({ pathname: `/spaces/${id}/${place}`, params: { tab: 'received', open: 'new' } } as Href)
        : (`/spaces/${id}/${place}` as Href),
    );

  const [erasing, setErasing] = useState(false);
  const [panel, setPanel] = useState<'pen' | 'eraser' | null>(null);
  const [pen, setPen] = useState<Pen>('pen');
  const [penSize, setPenSize] = useState(2);
  const [eraserSize, setEraserSize] = useState(2);
  const [color, setColor] = useState(PEN_COLORS[0]);
  const [confirmClear, setConfirmClear] = useState(false);

  const brush: Brush = erasing
    ? { tool: 'eraser', size: eraserSize, color: 0, rgb: null }
    : {
        tool: pen,
        size: penSize,
        // The palette index is what the app before the redesign can show.
        color: Math.max(0, PEN_COLORS.indexOf(color)),
        rgb: toRgb(color),
      };

  function open(next: 'pen' | 'eraser') {
    setErasing(next === 'eraser');
    setPanel(panel === next ? null : next);
  }

  const failed = !board.loading && !board.loaded && board.strokes.length === 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + Spacing.one }]}>
      {focused ? <StatusBar style="light" /> : null}
      <NightSky />

      <View
        style={styles.stage}
        // Hidden from screen readers while a secret covers it.
        importantForAccessibility={secret ? 'no-hide-descendants' : 'auto'}
      >
        <View style={[styles.flex, { paddingBottom: insets.bottom }]}>
          {board.loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={BOARD.accent} accessibilityLabel={t('room.loading')} />
            </View>
          ) : failed ? (
            <View style={styles.center}>
              <AppText variant="heading" style={styles.text}>
                {t('board.loadFailed')}
              </AppText>
              {board.error ? (
                <AppText variant="body" style={styles.muted}>
                  {board.error}
                </AppText>
              ) : null}
              <Button title={t('common.retry')} variant="secondary" onPress={board.reload} />
            </View>
          ) : (
            <BoardCanvas
              strokes={board.strokes}
              brush={brush}
              disabled={!partnerId}
              hint={t('board.hint')}
              label={t('board.label')}
              onStart={() => setPanel(null)}
              onDraw={board.draw}
            />
          )}
        </View>

        {/* Everything floats over the board, so it keeps the whole screen. */}
        {/* The pills hang right under the header and whatever banners it has. */}
        {panel || topHeight === 0 ? null : (
          <>
            <View
              pointerEvents="box-none"
              style={[styles.side, styles.sideEnd, { top: topHeight + Spacing.two }]}
            >
              <MessagesPill unread={unread} onOpen={go} />
            </View>
            <View
              pointerEvents="box-none"
              style={[styles.side, styles.sideStart, { top: topHeight + Spacing.two }]}
            >
              <UsPill
                onOpen={go}
                nudge={
                  partnerId ? (
                    <PingButton
                      spaceId={id}
                      partnerName={partnerName}
                      renderTrigger={(send) => <NudgeButton onNudge={send} />}
                    />
                  ) : null
                }
              />
            </View>
            {/* Between the two pills and out of the header, so nothing moves for it. */}
            <View pointerEvents="box-none" style={[styles.datePill, { top: topHeight }]}>
              <TodayDatePill spaceId={id} canAdd={!!partnerId} held={!!secret} />
            </View>
          </>
        )}

        <View
          pointerEvents="box-none"
          onLayout={(e) => setTopHeight(e.nativeEvent.layout.height)}
          style={styles.top}
        >
          <RoomHeader
            spaceId={id}
            statusesOf={space ? id : null}
            partnerId={partnerId}
            partnerName={partnerName}
            title={roomTitle(roomName, myName, partnerId ? partnerName : null)}
            onBack={() => router.back()}
            onRename={() => setNaming(true)}
            onDates={() => go('room-dates')}
          />
          <OfflineBanner />
          {alone ? (
            <>
              <Banner tone="warning" message={t('room.err.noPartner')} />
              <Button
                title={t('spaceR12.invitePartner')}
                variant="secondary"
                fullWidth
                onPress={() => router.push(`/spaces/${id}/invite`)}
              />
            </>
          ) : null}
          {board.saveError ? (
            <>
              <Banner tone="error" message={board.saveError} />
              <Button title={t('common.retry')} variant="secondary" onPress={board.retry} />
            </>
          ) : null}
        </View>

        <View
          pointerEvents="box-none"
          style={[styles.dock, { bottom: insets.bottom + Spacing.two }]}
        >
          {panel === 'pen' ? (
            <PenPanel
              pen={pen}
              size={penSize}
              color={color}
              saved={saved.colors}
              onPen={setPen}
              onSize={setPenSize}
              onColor={setColor}
              onSaveColor={saved.save}
            />
          ) : panel === 'eraser' ? (
            <EraserPanel
              size={eraserSize}
              onSize={setEraserSize}
              onClear={board.strokes.length > 0 ? () => setConfirmClear(true) : undefined}
            />
          ) : null}
          <ToolBar
            erasing={erasing}
            pen={pen}
            color={color}
            onPen={() => open('pen')}
            onEraser={() => open('eraser')}
            onColor={(hex) => {
              setErasing(false);
              setColor(hex);
              setPanel(null);
            }}
            onMoreColors={() => open('pen')}
            onUndo={board.undo}
          />
        </View>
      </View>

      {naming ? (
        <RoomNameSheet spaceId={id} saved={roomName} onClose={() => setNaming(false)} />
      ) : null}

      {secret ? (
        <SecretPopup key={secret} spaceId={id} secretId={secret} onClose={closeSecret} />
      ) : null}

      <Dialog
        visible={confirmClear}
        title={t('board.clearTitle')}
        message={t('board.clearMessage', { name: partnerName })}
        onDismiss={() => setConfirmClear(false)}
        actions={[
          {
            label: t('board.clear'),
            variant: 'danger',
            onPress: () => {
              setConfirmClear(false);
              setPanel(null);
              board.clear();
            },
          },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setConfirmClear(false) },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: BOARD.background },
  stage: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  text: { color: BOARD.text, textAlign: 'center' },
  muted: { color: BOARD.muted, textAlign: 'center' },
  top: {
    position: 'absolute',
    top: 0,
    start: Spacing.snug,
    end: Spacing.snug,
    gap: Spacing.two,
  },
  side: { position: 'absolute' },
  sideStart: { start: Spacing.two },
  sideEnd: { end: Spacing.two },
  datePill: {
    position: 'absolute',
    start: Spacing.six + Spacing.two,
    end: Spacing.six + Spacing.two,
    alignItems: 'center',
  },
  dock: {
    position: 'absolute',
    start: Spacing.snug,
    end: Spacing.snug,
    alignItems: 'center',
    gap: Spacing.two,
  },
});
