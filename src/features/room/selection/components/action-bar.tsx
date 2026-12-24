import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, IconButton, type IconName } from '@/components/ui';
import { MinTarget, Radius, Spacing, elevation } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { splitActions, type Action } from '../logic';

const ICONS: Record<Action, IconName> = {
  reply: 'reply',
  copy: 'content-copy',
  edit: 'pencil-outline',
  info: 'information-outline',
  pin: 'pin-outline',
  delete: 'trash-can-outline',
};

const LABELS: Record<Action, MessageKey> = {
  reply: 'reply.action',
  copy: 'room.copy',
  edit: 'room.edit',
  info: 'room.info',
  pin: 'reply.pin',
  delete: 'common.delete',
};

function look(action: Action, pinned: boolean): { icon: IconName; label: MessageKey } {
  if (action === 'pin' && pinned) return { icon: 'pin-off-outline', label: 'reply.unpin' };
  return { icon: ICONS[action], label: LABELS[action] };
}

/** The actions that fit, and the ones under "more", for this screen's width. */
export function useSplitActions(actions: Action[]) {
  const { width } = useWindowDimensions();
  return splitActions(actions, width - Spacing.one * 2, MinTarget);
}

/** The chat's header while a message is selected: close, then what can be done with it. */
export function ActionBar({
  shown,
  hasMore,
  pinned,
  onAction,
  onMore,
  onClose,
}: {
  shown: Action[];
  hasMore: boolean;
  pinned: boolean;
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
        { paddingTop: insets.top + Spacing.two, backgroundColor: theme.surface },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.slot}>
          <IconButton
            icon="close"
            size={24}
            accessibilityLabel={t('common.close')}
            onPress={onClose}
          />
        </View>
        <View style={styles.space} />
        {shown.map((action) => {
          const { icon, label } = look(action, pinned);
          return (
            <View key={action} style={styles.slot}>
              <IconButton
                icon={icon}
                size={24}
                accessibilityLabel={t(label)}
                onPress={() => onAction(action)}
              />
            </View>
          );
        })}
        {hasMore ? (
          <View style={styles.slot}>
            <IconButton
              icon="dots-vertical"
              size={24}
              accessibilityLabel={t('room.more')}
              onPress={onMore}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The less used actions, in words, under the bar's "more". */
export function MoreMenu({
  actions,
  pinned,
  onAction,
  onClose,
}: {
  actions: Action[];
  pinned: boolean;
  onAction: (action: Action) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useTranslation();
  return (
    <>
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View
        style={[
          styles.menu,
          { backgroundColor: theme.surface, borderColor: theme.border },
          elevation('mid', scheme === 'dark'),
        ]}
      >
        {actions.map((action) => {
          const { icon, label } = look(action, pinned);
          return (
            <Pressable
              key={action}
              accessibilityRole="menuitem"
              android_ripple={{ color: theme.backgroundSelected }}
              onPress={() => onAction(action)}
              style={styles.item}
            >
              <Icon name={icon} size={20} />
              <AppText>{t(label)}</AppText>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { justifyContent: 'flex-end', paddingHorizontal: Spacing.one, paddingBottom: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center' },
  slot: { width: MinTarget, height: MinTarget, alignItems: 'center', justifyContent: 'center' },
  space: { flex: 1 },
  menu: {
    position: 'absolute',
    top: Spacing.one,
    end: Spacing.two,
    minWidth: 180,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: Spacing.one,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    minHeight: MinTarget,
    paddingHorizontal: Spacing.three,
  },
});
