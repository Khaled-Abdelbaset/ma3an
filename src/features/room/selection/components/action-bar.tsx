import { useEffect, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  ToastAndroid,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type DropdownItem, type IconName } from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { spring, useMotion, usePressScale } from '@/lib/motion';

import { splitActions, type Action } from '../logic';

const BUBBLE = 40;
/** How long after one bubble the next pops in. */
const STAGGER_MS = 35;

/** The picture, the name shown (on a long press and under "more") and what is read out. */
type Look = { icon: IconName; name: MessageKey; spoken: MessageKey };

const LOOKS: Record<Action, Look> = {
  reply: { icon: 'reply', name: 'reply.action', spoken: 'reply.action' },
  copy: { icon: 'content-copy', name: 'room.copy', spoken: 'room.copy' },
  edit: { icon: 'pencil', name: 'room.edit', spoken: 'room.edit' },
  info: { icon: 'information-variant', name: 'room.info', spoken: 'room.info' },
  star: { icon: 'star', name: 'stars.add', spoken: 'stars.add' },
  pin: { icon: 'pin', name: 'reply.pin', spoken: 'room.a11y.pin' },
  delete: { icon: 'delete', name: 'common.delete', spoken: 'common.delete' },
};
const UNPIN: Look = { icon: 'pin-off', name: 'reply.unpin', spoken: 'room.a11y.unpin' };

const UNSTAR: Look = { icon: 'star-off', name: 'stars.remove', spoken: 'stars.remove' };

const lookOf = (action: Action, pinned: boolean, starred: boolean) =>
  action === 'pin' && pinned ? UNPIN : action === 'star' && starred ? UNSTAR : LOOKS[action];

/** The actions that fit, and the ones under "more", for this screen's width. */
export function useSplitActions(actions: Action[]) {
  const { width } = useWindowDimensions();
  return splitActions(actions, width - Spacing.one * 2, MinTarget);
}

/** The actions under "more", as rows of the dropdown menu. */
export function useMoreItems(
  actions: Action[],
  pinned: boolean,
  starred: boolean,
  onAction: (action: Action) => void,
): DropdownItem[] {
  const { t } = useTranslation();
  return actions.map((action) => {
    const look = lookOf(action, pinned, starred);
    return {
      icon: look.icon,
      label: t(look.name),
      accessibilityLabel: t(look.spoken),
      onPress: () => onAction(action),
    };
  });
}

/** A small round bubble with a full touch target: pops in, gives a little bounce when pressed. */
function Bubble({
  icon,
  name,
  spoken,
  order,
  onPress,
}: {
  icon: IconName;
  name: string;
  spoken: string;
  order: number;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { policy, duration } = useMotion();
  const press = usePressScale(0.86);
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = policy.transforms
      ? Animated.spring(enter, {
          toValue: 1,
          delay: order * STAGGER_MS,
          ...spring.bouncy,
          useNativeDriver: true,
        })
      : Animated.timing(enter, { toValue: 1, duration: duration(150), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [enter, order, policy.transforms, duration]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      // The name, for whoever does not know the picture.
      onLongPress={() => ToastAndroid.show(name, ToastAndroid.SHORT)}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={styles.slot}
    >
      <Animated.View
        style={{
          opacity: enter,
          transform: [{ scale: policy.transforms ? Animated.multiply(enter, press.scale) : 1 }],
        }}
      >
        <View style={[styles.bubble, { backgroundColor: theme.blush }]}>
          <Icon name={icon} size={20} color="onBlush" />
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** The chat's header while a message is selected: close, then what can be done with it. */
export function ActionBar({
  shown,
  hasMore,
  pinned,
  starred,
  onAction,
  onMore,
  onClose,
}: {
  shown: Action[];
  hasMore: boolean;
  pinned: boolean;
  starred: boolean;
  onAction: (action: Action) => void;
  onMore: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.bar,
        { paddingTop: insets.top + Spacing.two, backgroundColor: theme.background },
      ]}
    >
      <View style={styles.row}>
        <Bubble
          icon="close"
          name={t('common.close')}
          spoken={t('common.close')}
          order={0}
          onPress={onClose}
        />
        <View style={styles.space} />
        {shown.map((action, index) => {
          const look = lookOf(action, pinned, starred);
          return (
            <Bubble
              key={action}
              icon={look.icon}
              name={t(look.name)}
              spoken={t(look.spoken)}
              order={index + 1}
              onPress={() => onAction(action)}
            />
          );
        })}
        {hasMore ? (
          <Bubble
            icon="dots-vertical"
            name={t('room.more')}
            spoken={t('room.more')}
            order={shown.length + 1}
            onPress={onMore}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { justifyContent: 'flex-end', paddingHorizontal: Spacing.one, paddingBottom: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center' },
  slot: { width: MinTarget, height: MinTarget, alignItems: 'center', justifyContent: 'center' },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  space: { flex: 1 },
});
