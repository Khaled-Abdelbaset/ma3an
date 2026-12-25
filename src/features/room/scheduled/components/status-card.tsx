import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { STATUS_LOOKS, type CardStatus } from '../status-looks';

/**
 * A scheduled message as open lines, with a thin mark in the colour of where it is (the same mark
 * as a quoted reply). The colour is never the only sign: the status keeps its word and icon. One
 * without a status has no mark.
 */
export function StatusCard({ status, children }: { status?: CardStatus; children: ReactNode }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const look = status ? STATUS_LOOKS[status] : null;
  return (
    <View style={styles.card}>
      {look ? <View style={[styles.mark, { backgroundColor: theme[look.color] }]} /> : null}
      <View style={styles.words}>
        {look ? (
          <View style={styles.status}>
            <Icon name={look.icon} size={16} color={look.color} />
            <AppText variant="label" color={look.color}>
              {t(look.label)}
            </AppText>
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

/** A small text action under a message. */
export function CardAction({
  label,
  busy = false,
  onPress,
}: {
  label: string;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      hitSlop={hitSlopFor(Sizes.button - Spacing.one)}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { opacity: busy || pressed ? 0.6 : 1 }]}
    >
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: Spacing.snug, paddingVertical: Spacing.one },
  mark: { width: 3, borderRadius: Radius.pill },
  words: { flex: 1, gap: Spacing.one },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
  },
  action: { justifyContent: 'center', minHeight: Sizes.button - Spacing.one },
});
