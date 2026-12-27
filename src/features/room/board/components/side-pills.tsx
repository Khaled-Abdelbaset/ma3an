import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { Unread } from '../../menu/logic';
import { BOARD } from '../palette';
import { BoardButton } from './board-button';
import { Fold } from './fold';

export type RoomPlace =
  | 'room-chat'
  | 'room-secrets'
  | 'room-scheduled'
  | 'room-dates'
  | 'room-memories'
  | 'room-sitdown'
  | 'date-lock';

const ICON = 21;

type Place = { place: RoomPlace; icon: IconName; label: string; fresh?: boolean };

/** One place of the Room. A dot says something is new there. */
function PlaceButton({ item, onOpen }: { item: Place; onOpen: (place: RoomPlace) => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.label, item.fresh ? t('roomHome.new') : null]
        .filter(Boolean)
        .join('. ')}
      onPress={() => onOpen(item.place)}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <Icon name={item.icon} size={ICON} color={BOARD.text} />
      {/* The chat bubble gets its heart, like the others. */}
      {item.place === 'room-chat' ? (
        <View pointerEvents="none" style={styles.inside}>
          <Icon name="heart" size={8} color={BOARD.accent} />
        </View>
      ) : null}
      {item.fresh ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

/**
 * A slim pill that hangs from its toggle: the toggle stays at the top and the icons open
 * downwards below it. Folded, it keeps a dot when something inside is new.
 */
function Pill({
  icon,
  label,
  fresh = false,
  children,
}: {
  icon: IconName;
  label: string;
  fresh?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const dot = fresh && !open;
  return (
    <View style={styles.pill}>
      <BoardButton
        label={[
          label,
          t(open ? 'roomHome.fold' : 'roomHome.unfold'),
          dot ? t('roomHome.new') : null,
        ]
          .filter(Boolean)
          .join('. ')}
        onPress={() => setOpen(!open)}
        style={styles.toggle}
      >
        <Icon name={icon} size={ICON} color={BOARD.accent} />
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={14} color={BOARD.muted} />
        {dot ? <View style={styles.dot} /> : null}
      </BoardButton>
      <Fold open={open}>{children}</Fold>
    </View>
  );
}

/** At the end edge (the right, or the left in Arabic): chat, secret and scheduled messages. */
export function MessagesPill({
  unread,
  onOpen,
}: {
  unread: Unread;
  onOpen: (place: RoomPlace) => void;
}) {
  const { t } = useTranslation();
  const places: Place[] = [
    { place: 'room-chat', icon: 'chat-outline', label: t('board.chat'), fresh: unread.chat },
    {
      place: 'room-secrets',
      icon: 'email-seal-outline',
      label: t('secret.title'),
      fresh: unread.secret,
    },
    {
      place: 'room-scheduled',
      icon: 'email-heart-outline',
      label: t('later.title'),
      fresh: unread.scheduled,
    },
  ];
  return (
    <Pill
      icon="message-text-outline"
      label={t('roomHome.messages')}
      fresh={unread.chat || unread.secret || unread.scheduled}
    >
      {places.map((item) => (
        <PlaceButton key={item.place} item={item} onOpen={onOpen} />
      ))}
    </Pill>
  );
}

/**
 * At the other edge: the nudge, our memories, our dates and settings. The nudge needs a partner;
 * the others are always there.
 */
export function UsPill({
  nudge,
  onOpen,
}: {
  nudge: ReactNode;
  onOpen: (place: RoomPlace) => void;
}) {
  const { t } = useTranslation();
  return (
    <Pill icon="heart-outline" label={t('roomHome.us')}>
      {nudge}
      <PlaceButton
        item={{ place: 'room-memories', icon: 'tree-outline', label: t('memories.tree.button') }}
        onOpen={onOpen}
      />
      <PlaceButton
        item={{ place: 'room-sitdown', icon: 'flower-tulip-outline', label: t('sit.title') }}
        onOpen={onOpen}
      />
      <PlaceButton
        item={{ place: 'room-dates', icon: 'calendar-heart-outline', label: t('dates.title') }}
        onOpen={onOpen}
      />
      <PlaceButton
        item={{ place: 'date-lock', icon: 'heart-cog-outline', label: t('board.settings') }}
        onOpen={onOpen}
      />
    </Pill>
  );
}

/** The nudge heart, inside the pill above. */
export function NudgeButton({ onNudge }: { onNudge: () => void }) {
  const { t } = useTranslation();
  return (
    <BoardButton label={t('board.nudge')} onPress={onNudge}>
      <View style={styles.heart}>
        <Icon name="heart" size={ICON} color={BOARD.onAccent} />
      </View>
    </BoardButton>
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
  toggle: { width: MinTarget },
  item: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: BOARD.selected },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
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
