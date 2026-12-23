import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Banner,
  Button,
  EmptyState,
  IconButton,
  OfflineBanner,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { PingButton } from '@/features/pings/components/ping-button';
import { BoardCanvas, type Tool } from '@/features/room/board/components/board-canvas';
import { BoardToolbar } from '@/features/room/board/components/board-toolbar';
import { DockButton } from '@/features/room/board/components/dock-button';
import { useBoard } from '@/features/room/board/use-board';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { StatusStrip } from '@/features/status/components/status-strip';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/** MA3-322: the Room home, a board the couple draw on together. Drawing notifies nobody. */
export default function RoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { space, partnerId, partnerName, partnerAvatar, alone } = useCoupleRoom(id);
  const board = useBoard(id, partnerId);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(0);

  return (
    <View style={[styles.flex, { backgroundColor: theme.coupleSoft }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + Spacing.two,
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.title}>
          <IconButton
            icon="arrow-left"
            size={24}
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
          />
          {partnerId ? <Avatar name={partnerName} uri={partnerAvatar} size={40} /> : null}
          <AppText
            variant="heading"
            accessibilityRole="header"
            numberOfLines={1}
            style={styles.flex}
          >
            {partnerId ? partnerName : t('room.title')}
          </AppText>
        </View>
        {space?.type === 'couple' ? (
          <StatusStrip spaceId={id} partnerId={partnerId} partnerName={partnerName} />
        ) : null}
      </View>

      <View style={[styles.body, { paddingBottom: insets.bottom + Spacing.two }]}>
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
            <Button title={t('common.retry')} variant="ghost" onPress={board.retry} />
          </>
        ) : null}

        {board.loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.couple} accessibilityLabel={t('room.loading')} />
          </View>
        ) : !board.loaded && board.strokes.length === 0 ? (
          <View style={styles.center}>
            <EmptyState
              icon="cloud-off-outline"
              title={t('board.loadFailed')}
              message={board.error ?? undefined}
              actionLabel={t('common.retry')}
              onAction={board.reload}
            />
          </View>
        ) : (
          <BoardCanvas
            strokes={board.strokes}
            tool={tool}
            color={color}
            disabled={!partnerId}
            hint={t('board.hint', { name: partnerName })}
            label={t('board.label')}
            onDraw={board.draw}
            onErase={board.erase}
          />
        )}

        <BoardToolbar
          tool={tool}
          color={color}
          onTool={setTool}
          onColor={setColor}
          onUndo={board.undo}
        />
        <View style={styles.dock}>
          <DockButton
            icon="chat-outline"
            title={t('board.chat')}
            onPress={() => router.push(`/spaces/${id}/room-chat` as Href)}
          />
          {partnerId ? (
            <PingButton
              spaceId={id}
              partnerName={partnerName}
              renderTrigger={(open) => (
                <DockButton icon="hand-wave-outline" title={t('board.nudge')} onPress={open} />
              )}
            />
          ) : (
            <DockButton
              icon="hand-wave-outline"
              title={t('board.nudge')}
              onPress={() => {}}
              disabled
            />
          )}
          <DockButton
            icon="cog-outline"
            title={t('board.settings')}
            // The lock settings screen of the date lock (branch MA3-322-room-home-lock).
            onPress={() => router.push(`/spaces/${id}/date-lock` as Href)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomStartRadius: Radius.lg,
    borderBottomEndRadius: Radius.lg,
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  body: {
    flex: 1,
    gap: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.snug,
    paddingTop: Spacing.two,
  },
  center: { flex: 1, justifyContent: 'center' },
  dock: { flexDirection: 'row', gap: Spacing.two },
});
