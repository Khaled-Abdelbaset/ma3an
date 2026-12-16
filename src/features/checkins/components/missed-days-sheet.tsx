import { StyleSheet, View } from 'react-native';

import { AppText, AvatarStack, BottomSheet, Button, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getLanguage, useTranslation } from '@/i18n';
import { useKeepPrevious } from '@/hooks/use-keep-previous';

import { displayName, type PersonNames } from '../people';
import { joinNames, missedBy, type DayBreakdown, type DayItem } from '../space-view';

/**
 * Read-only: what slipped by on a past day, and who finished what (brief 4.2, question Q6).
 * It is built by `dayBreakdown`, the same rules as the 7-day strip, so the count in the title
 * is the strip's count. No scolding: the way out is "start fresh today", which closes it.
 */
export function MissedDaysSheet({
  breakdown,
  dayName,
  userId,
  names,
  onDismiss,
}: {
  /** null closes the sheet. */
  breakdown: DayBreakdown | null;
  /** The weekday in the app language, e.g. "Tuesday". */
  dayName: string;
  userId: string | undefined;
  names: PersonNames;
  onDismiss: () => void;
}) {
  const { t, formatNumber } = useTranslation();
  const shown = useKeepPrevious(breakdown);
  const slipped = shown?.items.filter((i) => !i.together) ?? [];
  const finished = shown?.items.filter((i) => i.together) ?? [];
  const arabic = getLanguage() === 'ar';

  function faces(item: DayItem) {
    return item.members.map((m) => ({
      name: m.userId === userId ? t('common.you') : displayName(m.userId, names),
      uri: names.avatars?.[m.userId],
      done: m.finished,
    }));
  }

  function slippedBy(item: DayItem): string {
    const who = missedBy(item, userId);
    const list = [
      ...(who.me ? [t('common.you')] : []),
      ...who.others.map((id) => displayName(id, names)),
    ];
    return t('spaceR12.missedBy', { names: joinNames(list, arabic) });
  }

  return (
    <BottomSheet visible={breakdown !== null} onDismiss={onDismiss} accessibilityLabel={dayName}>
      {shown ? (
        <>
          <AppText variant="heading" accessibilityRole="header">
            {shown.missed > 0
              ? t('spaceR12.missedTitle', { day: dayName, count: shown.missed })
              : t('spaceR12.missedNone', { day: dayName })}
          </AppText>

          {slipped.map((item) => (
            <View key={item.habit.id} style={styles.item}>
              <View style={styles.grow}>
                <AppText variant="bodyStrong" numberOfLines={2}>
                  {item.habit.title}
                </AppText>
                <AppText variant="caption" color="textSecondary" numberOfLines={2}>
                  {slippedBy(item)}
                </AppText>
              </View>
              <AvatarStack people={faces(item)} size={28} max={4} />
            </View>
          ))}

          {finished.length > 0 ? (
            <View style={styles.finished}>
              <View style={styles.line}>
                <Icon name="check-all" size={16} color="textSecondary" />
                <AppText variant="label" color="textSecondary">
                  {`${t('spaceR12.finishedHeader')} · ${formatNumber(finished.length)}`}
                </AppText>
              </View>
              {finished.map((item) => (
                <View key={item.habit.id} style={[styles.item, styles.dim]}>
                  <AppText
                    variant="body"
                    color="textSecondary"
                    numberOfLines={2}
                    style={styles.grow}
                  >
                    {item.habit.title}
                  </AppText>
                  <AvatarStack people={faces(item)} size={24} max={4} />
                </View>
              ))}
            </View>
          ) : null}

          <Button title={t('spaceR12.startFresh')} onPress={onDismiss} fullWidth />
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  dim: { opacity: 0.7 },
  finished: { gap: Spacing.one },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
