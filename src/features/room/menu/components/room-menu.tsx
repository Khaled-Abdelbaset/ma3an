import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, type IconName } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { BoardButton } from '../../board/components/board-button';
import { BOARD } from '../../board/palette';
import type { Unread } from '../logic';

export type RoomPlace = 'room-chat' | 'room-scheduled' | 'room-dates' | 'date-lock';

/**
 * The Room home's one menu: chat, scheduled messages, our dates and settings, each its own
 * place. A dot says where something of my partner's is new. It drops from the header over the
 * board, so the board keeps the whole screen.
 */
export function RoomMenu({
  unread,
  onOpen,
}: {
  unread: Unread;
  onOpen: (place: RoomPlace) => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const fresh = unread.chat || unread.scheduled;

  const places: {
    place: RoomPlace;
    icon: IconName;
    title: string;
    hint: string;
    fresh?: boolean;
  }[] = [
    {
      place: 'room-chat',
      icon: 'chat-outline',
      title: t('board.chat'),
      hint: t('roomMenu.chatHint'),
      fresh: unread.chat,
    },
    {
      place: 'room-scheduled',
      icon: 'email-heart-outline',
      title: t('later.title'),
      hint: t('roomMenu.laterHint'),
      fresh: unread.scheduled,
    },
    {
      place: 'room-dates',
      icon: 'calendar-heart',
      title: t('dates.title'),
      hint: t('roomMenu.datesHint'),
    },
    {
      place: 'date-lock',
      icon: 'cog-outline',
      title: t('board.settings'),
      hint: t('roomMenu.settingsHint'),
    },
  ];

  return (
    <>
      <BoardButton
        label={t(fresh ? 'roomMenu.openNew' : 'roomMenu.open')}
        onPress={() => setOpen(true)}
        style={styles.button}
      >
        <Icon name="heart-multiple-outline" size={24} color={BOARD.accent} />
        {fresh ? <View style={[styles.dot, styles.buttonDot]} /> : null}
      </BoardButton>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={[StyleSheet.absoluteFill, styles.dim]}
          accessibilityRole="button"
          accessibilityLabel={t('ui.sheet.close')}
          onPress={() => setOpen(false)}
        />
        <View
          accessibilityViewIsModal
          style={[styles.menu, { top: insets.top + Spacing.one + MinTarget + Spacing.two }]}
        >
          {places.map((item) => (
            <Pressable
              key={item.place}
              accessibilityRole="button"
              accessibilityLabel={[item.title, item.fresh ? t('roomMenu.new') : null, item.hint]
                .filter(Boolean)
                .join('. ')}
              onPress={() => {
                setOpen(false);
                onOpen(item.place);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.badge}>
                <Icon name={item.icon} size={22} color={BOARD.accent} />
              </View>
              <View style={styles.words}>
                <AppText variant="label" style={styles.title}>
                  {item.title}
                </AppText>
                <AppText variant="caption" style={styles.hint}>
                  {item.hint}
                </AppText>
              </View>
              {item.fresh ? <View style={styles.dot} /> : null}
            </Pressable>
          ))}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { backgroundColor: BOARD.panel, width: MinTarget },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: BOARD.accent },
  buttonDot: {
    position: 'absolute',
    top: Spacing.one,
    end: Spacing.one,
    borderWidth: 1,
    borderColor: BOARD.panel,
  },
  dim: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  menu: {
    position: 'absolute',
    end: Spacing.two,
    width: 300,
    maxWidth: '92%',
    padding: Spacing.two,
    gap: Spacing.one,
    backgroundColor: BOARD.panel,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    minHeight: 60,
    padding: Spacing.two,
    borderRadius: Radius.lg,
  },
  pressed: { backgroundColor: BOARD.selected },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BOARD.selected,
  },
  words: { flex: 1 },
  title: { color: BOARD.text },
  hint: { color: BOARD.muted },
});
