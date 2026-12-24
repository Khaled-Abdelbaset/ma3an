import { useIsFocused, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Dialog, Icon, OfflineBanner } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { RoomTodayBanner } from '@/features/dates/components/room-today-banner';
import { PingButton } from '@/features/pings/components/ping-button';
import { BoardButton } from '@/features/room/board/components/board-button';
import { BoardCanvas, type Brush } from '@/features/room/board/components/board-canvas';
import { BoardHeader } from '@/features/room/board/components/board-header';
import { ToolBar } from '@/features/room/board/components/tool-bar';
import { EraserPanel, PenPanel } from '@/features/room/board/components/tool-panel';
import type { Pen } from '@/features/room/board/logic';
import { BOARD, PEN_COLORS, toRgb } from '@/features/room/board/palette';
import { useBoard } from '@/features/room/board/use-board';
import { useSavedColors } from '@/features/room/board/use-saved-colors';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { StatusCircles } from '@/features/status/components/status-circles';
import { useTranslation } from '@/i18n';

/** The room kept under the board for the floating bar, so no drawing hides behind it. */
const BAR_SPACE = 68;

const STATUS_COLORS = {
  fill: BOARD.panel,
  line: BOARD.line,
  text: BOARD.text,
  muted: BOARD.muted,
  accent: BOARD.accent,
  halo: BOARD.background,
};

/** MA3-322: the Room home, a dark board the couple draw on together. Drawing notifies nobody. */
export default function RoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { space, partnerId, partnerName, alone } = useCoupleRoom(id);
  const board = useBoard(id, partnerId);
  const saved = useSavedColors(board.userId);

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
  const bottom = insets.bottom + Spacing.two;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + Spacing.one }]}>
      {focused ? <StatusBar style="light" /> : null}
      <BoardHeader
        partnerId={partnerId}
        partnerName={partnerName}
        onBack={() => router.back()}
        onDates={() => router.push(`/spaces/${id}/room-dates` as Href)}
        onChat={() => router.push(`/spaces/${id}/room-chat` as Href)}
        // The lock settings screen of the date lock.
        onSettings={() => router.push(`/spaces/${id}/date-lock` as Href)}
      />

      <View style={styles.stage}>
        <View style={[styles.flex, { paddingBottom: bottom + BAR_SPACE }]}>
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
              hint={t('board.hint', { name: partnerName })}
              label={t('board.label')}
              onStart={() => setPanel(null)}
              onDraw={board.draw}
            />
          )}
        </View>

        {/* Statuses and messages float over the top, so the board keeps the whole screen. */}
        <View pointerEvents="box-none" style={styles.messages}>
          <StatusCircles
            spaceId={space ? id : null}
            partnerId={partnerId}
            partnerName={partnerName}
            palette={STATUS_COLORS}
          />
          <OfflineBanner />
          <RoomTodayBanner spaceId={id} />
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

        {partnerId && !panel ? (
          <View style={[styles.nudge, { bottom: bottom + BAR_SPACE }]}>
            <PingButton
              spaceId={id}
              partnerName={partnerName}
              renderTrigger={(send) => (
                <BoardButton label={t('board.nudge')} onPress={send} style={styles.heart}>
                  <Icon name="heart" size={28} color={BOARD.onAccent} />
                </BoardButton>
              )}
            />
          </View>
        ) : null}

        <View pointerEvents="box-none" style={[styles.dock, { bottom }]}>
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
            onColor={() => open('pen')}
            onUndo={board.undo}
          />
        </View>
      </View>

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
  messages: {
    position: 'absolute',
    top: 0,
    start: Spacing.snug,
    end: Spacing.snug,
    gap: Spacing.two,
  },
  nudge: { position: 'absolute', end: Spacing.three },
  heart: { width: 56, height: 56, backgroundColor: BOARD.accent, borderRadius: Radius.pill },
  dock: {
    position: 'absolute',
    start: Spacing.snug,
    end: Spacing.snug,
    alignItems: 'center',
    gap: Spacing.two,
  },
});
