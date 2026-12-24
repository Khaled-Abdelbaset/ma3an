import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Dialog } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ReactionPicker } from '@/features/reactions/components/reaction-picker';
import type { useReactions } from '@/features/reactions/use-reactions';
import { describeStatus } from '@/features/status/describe';
import { currentOf } from '@/features/status/logic';
import { useStatuses } from '@/features/status/use-statuses';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

const CIRCLE = 40;

/**
 * Who the chat is with: my partner's status, as its emoji in a circle with its words. Without
 * one, their picture and name. The words (or picture and name) open my partner's page; the
 * status emoji offers the reactions. My own status is set on the Room home.
 */
export function PartnerHeader({
  spaceId,
  partnerId,
  partnerName,
  partnerAvatar,
  reactions,
  onOpen,
}: {
  spaceId: string | null;
  partnerId: string | undefined;
  partnerName: string;
  partnerAvatar: string | null | undefined;
  reactions: ReturnType<typeof useReactions>;
  /** Opens my partner's page. */
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { rows, now } = useStatuses(spaceId);
  const [open, setOpen] = useState(false);
  const current = partnerId ? currentOf(rows, partnerId, now) : null;
  const status = current ? describeStatus(current, t) : null;
  const mine = current ? reactions.of({ type: 'status', id: current.id }).mine : null;

  if (!status || !current) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={partnerId ? t('partner.open', { name: partnerName }) : t('room.title')}
        disabled={!partnerId}
        onPress={onOpen}
        style={styles.row}
      >
        {partnerId ? <Avatar name={partnerName} uri={partnerAvatar} size={CIRCLE} /> : null}
        <AppText
          variant="heading"
          accessibilityRole="header"
          numberOfLines={1}
          style={styles.words}
        >
          {partnerId ? partnerName : t('room.title')}
        </AppText>
      </Pressable>
    );
  }

  return (
    <>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('mood.a11yTheirs', { name: partnerName, status: status.label })}
          accessibilityHint={t('reaction.hintStatus')}
          accessibilityLiveRegion="polite"
          hitSlop={Spacing.one}
          onPress={() => setOpen(true)}
          style={[styles.circle, { borderColor: theme.couple, backgroundColor: theme.blush }]}
        >
          <AppText allowFontScaling={false} style={styles.emoji}>
            {status.emoji}
          </AppText>
          {mine ? (
            <AppText allowFontScaling={false} style={styles.reaction}>
              {mine}
            </AppText>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${status.label}. ${t('partner.open', { name: partnerName })}`}
          onPress={onOpen}
          style={styles.open}
        >
          <AppText variant="heading" numberOfLines={1}>
            {status.label}
          </AppText>
        </Pressable>
      </View>
      <Dialog
        visible={open}
        title={`${partnerName} · ${status.label}`}
        actions={[{ label: t('common.cancel'), variant: 'ghost', onPress: () => setOpen(false) }]}
        onDismiss={() => setOpen(false)}
      >
        <ReactionPicker
          mine={mine}
          onPick={(emoji) => {
            setOpen(false);
            reactions.toggle({ type: 'status', id: current.id }, emoji);
          }}
        />
      </Dialog>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 20, lineHeight: 28 },
  reaction: { position: 'absolute', bottom: -4, end: -6, fontSize: 13, lineHeight: 18 },
  words: { flexShrink: 1 },
  open: { flexShrink: 1, minHeight: CIRCLE, justifyContent: 'center' },
});
