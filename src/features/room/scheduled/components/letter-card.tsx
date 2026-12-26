import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { Envelope } from '@/features/secret/components/envelope';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { STATUS_LOOKS, type CardStatus } from '../status-looks';

/** Where a message is, in its own colour. The colour is never the only sign: icon and word too. */
export function StatusPill({ status }: { status: CardStatus }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const look = STATUS_LOOKS[status];
  return (
    <View style={[styles.status, { backgroundColor: theme[look.fill] }]}>
      <Icon name={look.icon} size={16} color={look.color} />
      <AppText variant="label" color={look.color}>
        {t(look.label)}
      </AppText>
    </View>
  );
}

type Props = {
  body: string;
  status?: CardStatus;
  /** The envelope is open once the words have been read. */
  read: boolean;
  onOpen: () => void;
  /** The lines under the words: when it goes or came. */
  children: ReactNode;
  actions?: ReactNode;
};

/** A scheduled message as a little letter. A tap opens it; its actions stay outside that tap. */
export function LetterCard({ body, status, read, onOpen, children, actions }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.card, { backgroundColor: theme.coupleSoft }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('later.letter.open')}
        onPress={onOpen}
        style={({ pressed }) => [styles.top, pressed && styles.pressed]}
      >
        <Envelope width={56} open={read} />
        <View style={styles.words}>
          {status ? <StatusPill status={status} /> : null}
          <AppText variant="bodyStrong" numberOfLines={3}>
            {body}
          </AppText>
          {children}
        </View>
      </Pressable>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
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
  card: { borderRadius: Radius.xl, padding: Spacing.three, gap: Spacing.two },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  words: { flex: 1, gap: Spacing.one },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.four },
  action: { justifyContent: 'center', minHeight: Sizes.button - Spacing.one },
  pressed: { opacity: 0.85 },
});
