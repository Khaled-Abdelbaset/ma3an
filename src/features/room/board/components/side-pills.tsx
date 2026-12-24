import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { Unread } from '../../menu/logic';
import { BOARD } from '../palette';
import { BoardButton } from './board-button';
import { Fold } from './fold';

export type RoomPlace = 'room-chat' | 'room-scheduled' | 'room-dates' | 'date-lock';

const ICON = 21;

/** The chevron that folds a pill, with a dot when something new is folded away. */
function FoldButton({
  open,
  fresh = false,
  onPress,
}: {
  open: boolean;
  fresh?: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const dot = fresh && !open;
  return (
    <BoardButton
      label={[t(open ? 'roomHome.fold' : 'roomHome.unfold'), dot ? t('roomHome.new') : null]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={styles.chevron}
    >
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={BOARD.muted} />
      {dot ? <View style={styles.dot} /> : null}
    </BoardButton>
  );
}

/**
 * The slim pill at the end edge (the right, or the left in Arabic): chat, scheduled messages,
 * our dates and settings, each its own place. A dot says where something is new.
 */
export function PlacesPill({
  unread,
  onOpen,
}: {
  unread: Unread;
  onOpen: (place: RoomPlace) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const places: { place: RoomPlace; icon: IconName; label: string; fresh?: boolean }[] = [
    { place: 'room-chat', icon: 'chat-outline', label: t('board.chat'), fresh: unread.chat },
    {
      place: 'room-scheduled',
      icon: 'email-heart-outline',
      label: t('later.title'),
      fresh: unread.scheduled,
    },
    { place: 'room-dates', icon: 'calendar-heart-outline', label: t('dates.title') },
    { place: 'date-lock', icon: 'heart-cog-outline', label: t('board.settings') },
  ];

  return (
    <View style={styles.pill}>
      <Fold open={open}>
        {places.map((item) => (
          <Pressable
            key={item.place}
            accessibilityRole="button"
            accessibilityLabel={[item.label, item.fresh ? t('roomHome.new') : null]
              .filter(Boolean)
              .join('. ')}
            onPress={() => onOpen(item.place)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <Icon name={item.icon} size={ICON} color={BOARD.text} />
            {/* The chat bubble gets its heart, like the other three. */}
            {item.place === 'room-chat' ? (
              <View pointerEvents="none" style={styles.inside}>
                <Icon name="heart" size={8} color={BOARD.accent} />
              </View>
            ) : null}
            {item.fresh ? <View style={styles.dot} /> : null}
          </Pressable>
        ))}
      </Fold>
      <FoldButton
        open={open}
        fresh={unread.chat || unread.scheduled}
        onPress={() => setOpen(!open)}
      />
    </View>
  );
}

/** The short pill at the other edge: the nudge heart. */
export function NudgePill({ onNudge }: { onNudge: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  return (
    <View style={styles.pill}>
      <Fold open={open}>
        <BoardButton label={t('board.nudge')} onPress={onNudge}>
          <View style={styles.heart}>
            <Icon name="heart" size={ICON} color={BOARD.onAccent} />
          </View>
        </BoardButton>
      </Fold>
      <FoldButton open={open} onPress={() => setOpen(!open)} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    padding: 2,
    backgroundColor: BOARD.panel,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.pill,
  },
  item: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: BOARD.selected },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: MinTarget },
  heart: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BOARD.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: Spacing.two,
    end: Spacing.two,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: BOARD.fresh,
  },
});
