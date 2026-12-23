import { StyleSheet, View } from 'react-native';

import { AppText, AvatarStack, Icon, ListRow, ProgressRing } from '@/components/ui';
import { Sizes, Spacing } from '@/constants/theme';
import { StatusBadge } from '@/features/status/components/status-badge';
import { describeStatus } from '@/features/status/describe';
import { showing } from '@/features/status/logic';
import { useStatuses } from '@/features/status/use-statuses';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { spaceAccent } from '@/lib/space-accent';

import { firstName, partnerOf, partnerToday, spaceStatus } from '../home-groups';
import { progressFraction } from '../home';
import type { SpaceSummary } from '../types';

/**
 * One space on the home (QA #42). Every row says the same four things, in the same order: the
 * SPACE NAME as the title, a status line ("2 of 5 done today"), the people as photos, and the
 * streak at the end. Only the shape follows the type (brief section 3): a couple is a 72dp rose
 * tile with both faces, a group a 56dp row with an avatar stack, a personal space a 56dp row with
 * a progress ring. The spoken label names the space, so numbers never float free of it.
 */
export function HomeSpaceRow({
  space,
  myId,
  onOpen,
}: {
  space: SpaceSummary;
  myId: string | undefined;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const { t, formatNumber } = useTranslation();
  const accent = spaceAccent(space.type, theme);
  const status = spaceStatus(space);
  const { done, total } = space.progress;
  const personal = space.type === 'personal';
  const couple = space.type === 'couple';

  const statusText =
    status === 'waiting'
      ? t('homeR5.status.waiting')
      : status === 'empty'
        ? t(personal ? 'homeR5.status.emptyPersonal' : 'homeR5.status.empty')
        : status === 'allDone'
          ? t(personal ? 'homeR5.status.allDonePersonal' : 'homeR5.status.allDone')
          : t('homeR6.progress', { done, total });

  const partner = couple ? partnerOf(space, myId) : undefined;
  // The couple's mood now: the latest unexpired status, else the other partner's (MA3-182).
  const moods = useStatuses(couple ? space.id : null);
  const latest = showing(moods.rows, moods.now)[0];
  const mood = latest ? describeStatus(latest, t) : null;
  const moodA11y =
    latest && mood
      ? latest.user_id === myId
        ? t('mood.a11yMine', { status: mood.label })
        : t('mood.a11yTheirs', {
            name: partner?.nickname || firstName(partner?.name ?? ''),
            status: mood.label,
          })
      : null;
  const partnerState = couple ? partnerToday(space, myId) : null;
  const faces = space.members.map((m) => ({
    name: m.name || t('common.member'),
    uri: m.avatarUrl,
    // On the couple tile a tick on the partner's face says they finished today.
    done: couple && m.userId !== myId && partnerState?.done === true,
  }));

  const streak =
    space.streak > 0 ? (
      <View style={styles.streak}>
        <Icon name="fire" size={16} color="streak" />
        <AppText variant="label" color="streak">
          {formatNumber(space.streak)}
        </AppText>
      </View>
    ) : null;

  const names = space.members
    .map((m) => m.nickname || firstName(m.name))
    .filter(Boolean)
    .join(', ');
  const a11y = [
    space.title,
    statusText,
    moodA11y,
    couple && partnerState
      ? t(partnerState.done ? 'homeR5.partnerDone' : 'homeR5.partnerWaiting', {
          name: partnerState.name,
        })
      : null,
    names ? t('homeR6.peopleA11y', { names }) : null,
    space.streak > 0
      ? t('homeR6.streakA11y', { days: t('streak.days', { count: space.streak }) })
      : null,
  ]
    .filter(Boolean)
    .join('. ');

  if (couple) {
    // The title is the space name (F17). The partner is small text and a photo, never the title.
    const partnerName = partner?.nickname || firstName(partner?.name ?? '');
    const subtitle = [
      partnerName ? t('homeR5.coupleWith', { name: partnerName }) : null,
      statusText,
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <ListRow
        height={Sizes.coupleTile}
        accent="couple"
        title={space.title}
        subtitle={subtitle}
        accessibilityLabel={a11y}
        onPress={onOpen}
        leading={<AvatarStack people={faces.slice(0, 2)} size={40} max={2} />}
        trailing={
          <View style={styles.trailing}>
            {mood ? <StatusBadge status={mood} /> : null}
            {streak ??
              (status === 'waiting' ? (
                <Icon name="account-plus-outline" size={22} color="coupleText" />
              ) : null)}
          </View>
        }
      />
    );
  }

  return (
    <ListRow
      height={Sizes.spaceRow}
      title={space.title}
      subtitle={statusText}
      accessibilityLabel={a11y}
      onPress={onOpen}
      leading={
        personal ? (
          <ProgressRing
            progress={progressFraction(done, total)}
            size={28}
            strokeWidth={3}
            color={accent.main}
          >
            {status === 'allDone' ? <Icon name="check" size={14} color="personal" /> : null}
          </ProgressRing>
        ) : (
          <AvatarStack people={faces} size={28} max={3} />
        )
      }
      trailing={streak}
    />
  );
}

const styles = StyleSheet.create({
  streak: { flexDirection: 'row', alignItems: 'center', gap: Spacing.half },
  trailing: { alignItems: 'flex-end', gap: Spacing.half },
});
