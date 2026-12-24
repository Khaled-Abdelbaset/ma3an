import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { SOFT_RADIUS } from '@/components/ui/soft';
import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { STATUS_LOOKS, type CardStatus } from '../status-looks';

/**
 * A scheduled message as a soft card, coloured by where it is. The colour is never the only
 * sign: the status keeps its word and icon. A card without a status is a plain one.
 */
export function StatusCard({ status, children }: { status?: CardStatus; children: ReactNode }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const look = status ? STATUS_LOOKS[status] : null;
  return (
    <View style={[styles.card, { backgroundColor: look ? theme[look.fill] : theme.pill }]}>
      {look ? (
        <View style={[styles.status, { backgroundColor: theme.pill }]}>
          <Icon name={look.icon} size={16} color={look.color} />
          <AppText variant="label" color={look.color}>
            {t(look.label)}
          </AppText>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A small rounded action inside a card. */
export function CardAction({
  icon,
  label,
  busy = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  busy?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      hitSlop={hitSlopFor(Sizes.button - Spacing.one)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: theme.pill, opacity: busy || pressed ? 0.6 : 1 },
      ]}
    >
      <Icon name={icon} size={16} color="textSecondary" />
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: SOFT_RADIUS, padding: Spacing.three, gap: Spacing.two },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: Sizes.button - Spacing.one,
    paddingHorizontal: Spacing.snug,
    borderRadius: Radius.pill,
  },
});
