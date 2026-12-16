import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, BottomSheet, Button, Icon, IconButton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useKeepPrevious } from '@/hooks/use-keep-previous';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { toggleDelta } from '../logic';
import { displayName, memberStatuses, statusText, type PersonNames } from '../people';
import { sortByFinish } from '../space-view';
import type { CheckinRow, HabitRow, MemberRow } from '../types';

/**
 * Everything the row hides: every person's progress (newest finish first, never a ranking),
 * done together, my own controls, the counter screen and edit. It is also how a habit that is
 * not scheduled today stays reachable and editable.
 */
export function HabitSheet({
  habit,
  due,
  members,
  checkins,
  userId,
  names,
  together,
  waiting,
  onBump,
  onEdit,
  onOpenMisbaha,
  onDismiss,
}: {
  /** null closes the sheet. */
  habit: HabitRow | null;
  /** The habit is scheduled today. A resting one shows no controls, only its details. */
  due: boolean;
  members: MemberRow[];
  checkins: CheckinRow[];
  userId: string | undefined;
  names: PersonNames;
  together: boolean;
  waiting: boolean;
  onBump: (habit: HabitRow, delta: number) => void;
  onEdit: (habit: HabitRow) => void;
  onOpenMisbaha: (habit: HabitRow) => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  // Keeps the content while the sheet slides out.
  const shown = useKeepPrevious(habit);
  const statuses = shown ? sortByFinish(memberStatuses(shown.id, members, checkins, userId)) : [];
  const mine = statuses.find((s) => s.userId === userId);
  const isCounter = shown?.kind === 'counter';

  return (
    <BottomSheet visible={habit !== null} onDismiss={onDismiss} accessibilityLabel={shown?.title}>
      {shown ? (
        <>
          <View style={styles.head}>
            <View style={styles.grow}>
              <AppText variant="heading" accessibilityRole="header">
                {shown.title}
              </AppText>
              {!due ? (
                <AppText variant="caption" color="textSecondary">
                  {t('spaceR12.notDueToday')}
                </AppText>
              ) : null}
            </View>
            <IconButton
              icon="pencil-outline"
              accessibilityLabel={t('spaceR12.sheetEdit')}
              onPress={() => onEdit(shown)}
            />
          </View>

          {together || waiting ? (
            <View style={styles.line}>
              <Icon
                name={together ? 'check-all' : 'check'}
                size={18}
                color={together ? 'success' : 'textSecondary'}
              />
              <AppText variant="label" color={together ? 'success' : 'textSecondary'}>
                {together
                  ? members.length > 1
                    ? t('habitCard.togetherMany')
                    : t('habitCard.togetherSolo')
                  : t('habitCard.doneWaiting')}
              </AppText>
            </View>
          ) : null}

          {due && isCounter ? (
            <View style={styles.counter}>
              <IconButton
                icon="minus"
                accessibilityLabel={t('habitCard.decrease')}
                disabled={(mine?.count ?? 0) <= 0}
                onPress={() => onBump(shown, -1)}
              />
              <AppText variant="title">
                {`${formatNumber(mine?.count ?? 0)} / ${formatNumber(shown.target)}`}
              </AppText>
              <IconButton
                icon="plus"
                tone="primary"
                accessibilityLabel={t('habitCard.increase')}
                disabled={(mine?.count ?? 0) >= shown.target}
                onPress={() => onBump(shown, 1)}
              />
            </View>
          ) : null}
          {due && !isCounter ? (
            <Button
              title={mine?.finished ? t('habitCard.finished') : t('habitCard.markDone')}
              variant={mine?.finished ? 'outline' : 'primary'}
              icon={mine?.finished ? 'undo' : 'check'}
              onPress={() => onBump(shown, toggleDelta(mine?.count ?? 0))}
            />
          ) : null}

          {statuses.length > 0 ? (
            <View style={styles.people}>
              <AppText variant="label" color="textSecondary">
                {t('spaceR12.sheetPeople')}
              </AppText>
              {statuses.map((status) => {
                const name =
                  status.userId === userId ? t('common.you') : displayName(status.userId, names);
                const text = statusText(status, shown);
                return (
                  <View
                    key={status.userId}
                    accessible
                    accessibilityLabel={`${name}, ${text}`}
                    style={styles.person}
                  >
                    <Avatar
                      name={name}
                      uri={names.avatars?.[status.userId]}
                      size={36}
                      done={status.finished}
                    />
                    <View style={styles.grow}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {name}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={status.finished ? 'success' : 'textSecondary'}
                        numberOfLines={1}
                      >
                        {text}
                      </AppText>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          {isCounter ? (
            <Button
              title={t('habitCard.openMisbaha')}
              variant="secondary"
              icon="counter"
              onPress={() => onOpenMisbaha(shown)}
            />
          ) : null}
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <Button
            title={t('spaceR12.sheetEdit')}
            variant="outline"
            icon="pencil-outline"
            onPress={() => onEdit(shown)}
          />
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  people: { gap: Spacing.two },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  rule: { height: StyleSheet.hairlineWidth },
});
