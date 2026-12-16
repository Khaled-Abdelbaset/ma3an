import { StyleSheet, View } from 'react-native';

import { AppText, AvatarStack, Icon, ListRow, ProgressRing } from '@/components/ui';
import { Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { spaceAccent } from '@/lib/space-accent';

import { firstName, partnerOf, partnerToday, spaceStatus } from '../home-groups';
import { progressFraction } from '../home';
import type { SpaceSummary } from '../types';

/**
 * One space on the home, shaped by its type (brief section 3): the couple is a 72dp rose tile
 * with both faces, a group is a 56dp row with an avatar stack and "3 of 5", a personal space
 * is the quietest 48dp row with a thin ring.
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

  const statusText =
    status === 'waiting'
      ? t('homeR5.status.waiting')
      : status === 'empty'
        ? t(personal ? 'homeR5.status.emptyPersonal' : 'homeR5.status.empty')
        : status === 'allDone'
          ? t(personal ? 'homeR5.status.allDonePersonal' : 'homeR5.status.allDone')
          : t('homeR5.status.progress', { done, total });

  const faces = space.members.map((m) => ({ name: m.name || t('common.member') }));
  const streak =
    space.streak > 0 ? (
      <View style={styles.streak}>
        <Icon name="fire" size={16} color="streak" />
        <AppText variant="label" color="streak">
          {formatNumber(space.streak)}
        </AppText>
      </View>
    ) : null;
  const a11y = t('homeR5.rowA11y', { title: space.title, status: statusText });

  if (space.type === 'couple') {
    const partner = partnerOf(space, myId);
    const partnerName = partner?.nickname || firstName(partner?.name ?? '');
    const today = partnerToday(space, myId);
    const partnerLine = today
      ? t(today.done ? 'homeR5.partnerDone' : 'homeR5.partnerWaiting', { name: today.name })
      : null;
    const parts = [
      partnerName ? t('homeR5.coupleWith', { name: partnerName }) : null,
      statusText,
      partnerLine,
    ];
    const subtitle = parts.filter(Boolean).join(' · ');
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
          streak ??
          (status === 'waiting' ? (
            <Icon name="account-plus-outline" size={22} color="coupleText" />
          ) : null)
        }
      />
    );
  }

  if (space.type === 'group') {
    return (
      <ListRow
        height={Sizes.spaceRow}
        title={space.title}
        subtitle={status === 'progress' ? undefined : statusText}
        accessibilityLabel={a11y}
        onPress={onOpen}
        leading={<AvatarStack people={faces} size={28} max={3} />}
        trailing={
          <View style={styles.end}>
            {total > 0 ? (
              <AppText variant="label" style={{ color: accent.text }}>
                {`${formatNumber(done)}/${formatNumber(total)}`}
              </AppText>
            ) : null}
            {streak}
          </View>
        }
      />
    );
  }

  return (
    <ListRow
      height={Sizes.personalRow}
      title={space.title}
      accessibilityLabel={a11y}
      onPress={onOpen}
      leading={
        <ProgressRing
          progress={progressFraction(done, total)}
          size={28}
          strokeWidth={3}
          color={accent.main}
        >
          {status === 'allDone' ? <Icon name="check" size={14} color="personal" /> : null}
        </ProgressRing>
      }
      trailing={
        <View style={styles.end}>
          <AppText variant="label" color="textSecondary">
            {total > 0 ? `${formatNumber(done)}/${formatNumber(total)}` : '–'}
          </AppText>
          {streak}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  streak: { flexDirection: 'row', alignItems: 'center', gap: Spacing.half },
  end: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
