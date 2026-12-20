import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Icon, Skeleton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  STATUS_ICONS,
  STATUS_TONES,
  shownStreakLine,
  type SpaceStatus,
} from '@/features/spaces/status';
import type { SpaceType } from '@/features/spaces/types';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import type { HeroPalette } from '../today-view';

export type Face = { userId: string; name: string; uri?: string | null; isMe: boolean };

const GROUP_FACES = 5;

/**
 * The top of the space screen, on the space's own background. A couple shows two faces and
 * both names (tap the partner to open the member sheet), a group a row of faces (tap one) and
 * its name, a personal space only its name. Under it: the streak and today's tally.
 */
export function SpaceTop({
  type,
  title,
  faces,
  streak,
  streakCapped,
  done,
  counted,
  palette,
  coupleNames,
  status,
  onEditStatus,
  onOpenFace,
  onOpenAll,
}: {
  type: SpaceType;
  /** null while the space's appearance is loading. */
  title: string | null;
  faces: Face[];
  streak: number;
  streakCapped: boolean;
  done: number;
  counted: number;
  palette: HeroPalette;
  /** "Khaled & Sara", only used for a couple with a partner. */
  coupleNames: string | null;
  /** MA3-32: the custom status line, or null to show the automatic streak. */
  status: SpaceStatus | null;
  /** Any member taps the line to change it. */
  onEditStatus: () => void;
  onOpenFace: (userId: string) => void;
  /** The "+n" chip of a big group opens the full list. */
  onOpenAll: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const allDone = counted > 0 && done === counted;
  const shownFaces = type === 'group' ? faces.slice(0, GROUP_FACES) : faces;
  const hidden = type === 'group' ? Math.max(0, faces.length - GROUP_FACES) : 0;
  const size = type === 'couple' ? 56 : 44;
  const line = shownStreakLine(status);
  const heading = type === 'couple' && coupleNames ? coupleNames : title;

  return (
    <View style={styles.top}>
      {type !== 'personal' ? (
        <View style={styles.faces}>
          {shownFaces.map((face, index) => {
            const avatar = (
              <View
                style={[
                  styles.ring,
                  { borderColor: palette.background, marginStart: index === 0 ? 0 : -size * 0.28 },
                ]}
              >
                <Avatar name={face.name} uri={face.uri} size={size} />
              </View>
            );
            return face.isMe ? (
              <View key={face.userId}>{avatar}</View>
            ) : (
              <Pressable
                key={face.userId}
                accessibilityRole="button"
                accessibilityLabel={t('spaceR12.openMember', { name: face.name })}
                onPress={() => onOpenFace(face.userId)}
              >
                {avatar}
              </Pressable>
            );
          })}
          {hidden > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('spaceR12.moreMembers')}
              onPress={onOpenAll}
              style={[
                styles.more,
                {
                  width: size + 4,
                  height: size + 4,
                  borderRadius: (size + 4) / 2,
                  backgroundColor: theme.surfaceSoft,
                  borderColor: palette.background,
                  marginStart: -size * 0.28,
                },
              ]}
            >
              <AppText variant="label" color="textSecondary">{`+${formatNumber(hidden)}`}</AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {heading === null ? (
        <Skeleton width={160} height={28} />
      ) : (
        <AppText
          variant="title"
          accessibilityRole="header"
          style={[styles.center, { color: palette.foreground }]}
          numberOfLines={2}
        >
          {heading}
        </AppText>
      )}

      <View style={styles.chips}>
        {line.kind === 'custom' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('status.edit', { text: line.status.text })}
            onPress={onEditStatus}
            style={[styles.chip, { backgroundColor: theme[STATUS_TONES[line.status.tone].soft] }]}
          >
            <Icon
              name={STATUS_ICONS[line.status.icon]}
              size={18}
              color={STATUS_TONES[line.status.tone].color}
            />
            <AppText variant="label" color={STATUS_TONES[line.status.tone].color} numberOfLines={1}>
              {line.status.text}
            </AppText>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('streak.label', { count: streak })}. ${t('status.title')}`}
            onPress={onEditStatus}
            style={[styles.chip, { backgroundColor: theme.streakSoft }]}
          >
            <Icon name="fire" size={18} color="streak" />
            <AppText variant="label" color="streak">
              {streak > 0
                ? t(streakCapped ? 'streak.daysCapped' : 'streak.days', { count: streak })
                : t('todayUi.streakStart')}
            </AppText>
          </Pressable>
        )}
        {counted > 0 ? (
          <View
            accessible
            accessibilityLabel={t('today.together', { done, total: counted })}
            style={[styles.chip, { backgroundColor: theme.surface }]}
          >
            <Icon
              name={allDone ? 'check-decagram' : 'check'}
              size={18}
              color={allDone ? 'success' : 'textSecondary'}
            />
            <AppText variant="label" color={allDone ? 'success' : 'text'}>
              {t('todayUi.sectionProgress', {
                done: formatNumber(done),
                total: formatNumber(counted),
              })}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: Spacing.two },
  faces: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderWidth: 2, borderRadius: 999 },
  more: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  center: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
    borderRadius: Radius.pill,
  },
});
