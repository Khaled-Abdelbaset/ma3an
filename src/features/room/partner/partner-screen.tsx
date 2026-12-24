import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, Icon, ScreenHeader, type IconName } from '@/components/ui';
import { MaxContentWidth, MinTarget, Radius, Spacing } from '@/constants/theme';
import { useLocalDay, useSpecialDates } from '@/features/dates/use-dates';
import { ReactionPicker } from '@/features/reactions/components/reaction-picker';
import { useReactions } from '@/features/reactions/use-reactions';
import { describeStatus } from '@/features/status/describe';
import { currentOf } from '@/features/status/logic';
import { useStatuses } from '@/features/status/use-statuses';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { daysOfUs } from '../days-of-us';
import { useCoupleRoom } from '../use-couple-room';

const PICTURE = 120;

/** Where each shortcut leads; every one is a screen the Room already has or keeps. */
const SHORTCUTS: { place: string; icon: IconName; label: MessageKey }[] = [
  { place: 'room-pins', icon: 'pin-outline', label: 'partner.pinned' },
  { place: 'room-starred', icon: 'star-outline', label: 'partner.starred' },
  { place: 'room-photos', icon: 'image-multiple-outline', label: 'partner.photos' },
  { place: 'room-search', icon: 'magnify', label: 'search.title' },
  { place: 'room-moods', icon: 'emoticon-outline', label: 'moods.title' },
  { place: 'room-storage', icon: 'chart-donut', label: 'media.menu.storage' },
  { place: 'date-lock', icon: 'cog-outline', label: 'partner.settings' },
];

/** A soft rounded row, no border. */
function Row({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.surface },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.badge, { backgroundColor: theme.blush }]}>
        <Icon name={icon} size={20} color="onBlush" />
      </View>
      <AppText variant="bodyStrong" style={styles.flex}>
        {label}
      </AppText>
      <Icon name="chevron-right" size={20} color="textSecondary" />
    </Pressable>
  );
}

/**
 * MA3-322: my partner's page, opened from the chat header: who they are to me, how they are,
 * our days, and the ways into what we keep. The name is my nickname for them, private to me.
 */
export function PartnerScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { partnerId, partnerName, partnerAvatar, partnerRealName } = useCoupleRoom(spaceId);
  const { rows, now } = useStatuses(spaceId);
  const reactions = useReactions(spaceId);
  const today = useLocalDay();
  const { data: dates } = useSpecialDates(spaceId);
  const [reacting, setReacting] = useState(false);

  const current = partnerId ? currentOf(rows, partnerId, now) : null;
  const status = current ? describeStatus(current, t) : null;
  const mine = current ? reactions.of({ type: 'status', id: current.id }).mine : null;
  const together = dates ? daysOfUs(dates, today) : null;
  const go = (place: string) => router.push(`/spaces/${spaceId}/${place}` as Href);

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader
        title={t('partner.title', { name: partnerName })}
        onBack={() => router.back()}
      />
      <View style={styles.who}>
        <Avatar name={partnerName} uri={partnerAvatar} size={PICTURE} />
        <AppText variant="title" accessibilityRole="header" style={styles.center}>
          {partnerName}
        </AppText>
        {partnerRealName && partnerRealName !== partnerName ? (
          <AppText variant="caption" color="textSecondary">
            {t('partner.realName', { name: partnerRealName })}
          </AppText>
        ) : null}
      </View>

      <View style={[styles.status, { backgroundColor: theme.blush }]}>
        <Pressable
          accessibilityRole={current ? 'button' : 'text'}
          accessibilityLabel={t('mood.a11yTheirs', {
            name: partnerName,
            status: status?.label ?? t('mood.none'),
          })}
          accessibilityHint={current ? t('reaction.hintStatus') : undefined}
          disabled={!current}
          onPress={() => setReacting((open) => !open)}
          style={styles.statusLine}
        >
          {status ? (
            <AppText allowFontScaling={false} style={styles.emoji}>
              {status.emoji}
            </AppText>
          ) : null}
          <AppText variant="bodyStrong" color="onBlush" style={styles.center}>
            {status?.label ?? t('partner.noStatus')}
          </AppText>
          {mine ? <AppText>{mine}</AppText> : null}
        </Pressable>
        {reacting && current ? (
          <ReactionPicker
            mine={mine}
            onPick={(emoji) => {
              setReacting(false);
              reactions.toggle({ type: 'status', id: current.id }, emoji);
            }}
          />
        ) : null}
      </View>

      <Row
        icon="calendar-heart-outline"
        label={together ?? t('dates.title')}
        onPress={() => go('room-dates')}
      />
      <View style={styles.list}>
        {SHORTCUTS.map(({ place, icon, label }) => (
          <Row key={place} icon={icon} label={t(label)} onPress={() => go(place)} />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  who: { alignItems: 'center', gap: Spacing.one },
  center: { textAlign: 'center' },
  status: { borderRadius: Radius.xl, padding: Spacing.snug, gap: Spacing.two },
  statusLine: {
    minHeight: MinTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  emoji: { fontSize: 28, lineHeight: 36 },
  list: { gap: Spacing.two },
  row: {
    minHeight: MinTarget + Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    paddingHorizontal: Spacing.snug,
    borderRadius: Radius.xl,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});
