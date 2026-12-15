import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, Card, Icon, ProgressRing } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import { avatarOverflow, cardTone, progressFraction } from '../home';
import { hasMissingMembers, isInvitable, memberCountLabel, spaceTypeLabel } from '../logic';
import type { SpaceSummary } from '../types';

const MAX_AVATARS = 4;
const AVATAR_SIZE = 28;

/**
 * A space on the home screen: progress ring (today's done X of Y), title, member avatars and
 * streak. With a space color the card takes it and the text switches to black or white by
 * luminance, so it stays readable on every palette color.
 */
export function SpaceCard({
  space,
  onOpen,
  onInvite,
}: {
  space: SpaceSummary;
  onOpen: () => void;
  onInvite: () => void;
}) {
  const theme = useTheme();
  const { t, formatNumber } = useTranslation();
  const { done, total } = space.progress;
  const tone = cardTone(space.color);
  const textColor = tone?.text ?? theme.text;
  const mutedColor = tone?.muted ?? theme.textSecondary;
  const ringColor = tone?.ring ?? theme.primary;
  const allDone = total > 0 && done >= total;
  const showInvite =
    isInvitable(space.type) && hasMissingMembers(space.memberCount, space.maxMembers);
  const { shown, extra } = avatarOverflow(space.members, MAX_AVATARS);

  return (
    <Card
      onPress={onOpen}
      accessibilityLabel={t('homeR4.cardA11y', { title: space.title, done, total })}
      style={tone ? { backgroundColor: tone.background } : undefined}
    >
      <View style={styles.row}>
        <ProgressRing
          progress={progressFraction(done, total)}
          size={68}
          strokeWidth={7}
          color={ringColor}
          trackColor={
            tone
              ? tone.text === '#000000'
                ? 'rgba(0,0,0,0.12)'
                : 'rgba(255,255,255,0.22)'
              : undefined
          }
          accessibilityLabel={t('homeR4.progressA11y', { done, total })}
        >
          {allDone ? (
            <Icon name="check" size={28} color={ringColor} />
          ) : (
            <AppText variant="label" style={{ color: textColor }}>
              {total === 0 ? '–' : `${formatNumber(done)}/${formatNumber(total)}`}
            </AppText>
          )}
        </ProgressRing>

        <View style={styles.body}>
          <AppText variant="heading" numberOfLines={1} style={{ color: textColor }}>
            {space.title}
          </AppText>
          <AppText variant="caption" numberOfLines={1} style={{ color: mutedColor }}>
            {spaceTypeLabel(space.type)} · {memberCountLabel(space.memberCount, space.maxMembers)}
          </AppText>
          <AppText variant="caption" numberOfLines={1} style={{ color: mutedColor }}>
            {total === 0
              ? t('homeR4.cardNoTasks')
              : allDone
                ? t('homeR4.cardDone')
                : t('space.card.today', { done, total })}
          </AppText>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.avatars}>
          {shown.map((member, i) => (
            <View
              key={member.userId}
              style={[
                styles.avatarWrap,
                i > 0 && { marginStart: -Spacing.two },
                { borderColor: tone?.background ?? theme.surface },
              ]}
            >
              <Avatar name={member.name || t('common.member')} size={AVATAR_SIZE} />
            </View>
          ))}
          {extra > 0 ? (
            <AppText variant="caption" style={[styles.extra, { color: mutedColor }]}>
              {t('homeR4.membersMore', { count: extra })}
            </AppText>
          ) : null}
        </View>

        {space.streak > 0 ? (
          <View style={[styles.streak, { backgroundColor: theme.streakSoft }]}>
            <Icon name="fire" size={16} color="streak" />
            <AppText variant="label" color="streak">
              {t('streak.days', { count: space.streak })}
            </AppText>
          </View>
        ) : null}
      </View>

      {showInvite ? (
        <Button
          title={t('space.card.invite')}
          icon="account-plus-outline"
          variant={tone ? 'outline' : 'secondary'}
          onPress={onInvite}
          style={styles.invite}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  body: { flex: 1, gap: Spacing.half },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  avatars: { flexDirection: 'row', alignItems: 'center' },
  avatarWrap: { borderWidth: 2, borderRadius: 999 },
  extra: { marginStart: Spacing.two },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: 999,
  },
  invite: { marginTop: Spacing.three, alignSelf: 'stretch' },
});
