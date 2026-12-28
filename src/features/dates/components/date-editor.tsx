import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Chip,
  Dialog,
  EmptyState,
  Entrance,
  Icon,
  KeyboardScreen,
  SwitchRow,
  useWarm,
  WarmButton,
  WarmCard,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { DateTimeSheet } from '@/components/ui/date-time-sheet';
import { FontFamily, Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { requestReminderSync } from '@/features/reminders/sync';
import { formatReminderTime, parseRemindAt } from '@/features/reminders/time';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation, type MessageKey } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

import { deleteSpecialDate, saveSpecialDate, type DateDraft } from '../api';
import { longDay } from '../format';
import {
  DATE_ICONS,
  DEFAULT_OFFSETS,
  REMINDER_OFFSETS,
  TITLE_MAX,
  kindFor,
  toggleOffset,
  viewDate,
  type SpecialDate,
} from '../logic';
import { useLocalDay, useSpecialDates } from '../use-dates';
import { IconCircle } from './date-list';

/** V10-19: the whole date on one card. It is named, dated and counted where it shows. */
function DateCard({ spaceId, existing }: { spaceId: string; existing?: SpecialDate }) {
  const router = useRouter();
  const theme = useTheme();
  const warm = useWarm();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const { t } = useTranslation();
  const { clock } = useTimeFormat();
  const today = useLocalDay();
  const userId = useSession().session?.user.id ?? '';

  const [title, setTitle] = useState(existing?.title ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? 'heart');
  const [day, setDay] = useState<string | null>(existing?.date ?? null);
  const [time, setTime] = useState(existing?.time ?? null);
  const [yearly, setYearly] = useState(existing?.kind === 'anniversary');
  const [offsets, setOffsets] = useState(existing?.offsets ?? DEFAULT_OFFSETS);
  const [showOnHome, setShowOnHome] = useState(existing?.showOnHome ?? false);
  const [picking, setPicking] = useState(false);
  const [editingReminders, setEditingReminders] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kind = day ? kindFor(day, yearly, today, existing) : null;
  // "Days together" counts days, so it has no time of day.
  const shownTime = kind === 'together' ? null : time;
  const clockTime = parseRemindAt(shownTime);
  const dayLabel = !day
    ? t('dates.choose')
    : clockTime
      ? `${longDay(day)} · ${formatReminderTime(clockTime, clock)}`
      : longDay(day);

  function result(): string {
    if (!day || !kind) return t('ourDates.pickFirst');
    const view = viewDate(
      { id: '', spaceId, title, date: day, time: shownTime, kind, icon, offsets, showOnHome },
      today,
    );
    if (kind === 'together') return t('ourDates.daysOfUs', { count: view.elapsed });
    if (view.isToday) return t('dates.today');
    if (view.passed) return t('dates.passed');
    return t('ourDates.toGo', { count: view.daysToNext ?? 0 });
  }

  const when = offsets
    .map((offset) => t(`dates.offset.${offset}` as MessageKey))
    .join(t('ourDates.remindSeparator'));
  const reminderLine = !offsets.length
    ? t('ourDates.remindNone')
    : t(kind === 'together' ? 'ourDates.remindMilestones' : 'ourDates.remind', { when });

  function done() {
    // Leave first: after a delete the refetch would show this screen without its date.
    router.back();
    void client.invalidateQueries({ queryKey: queryKeys.roomDates(userId, spaceId) });
    // Reminders change with the date, and a first one may still need the permission.
    requestReminderSync({ askAgain: offsets.length > 0 });
  }

  async function save() {
    if (!title.trim()) return setError(t('dates.errTitle'));
    if (!day || !kind) return setError(t('dates.errDay.missing'));
    setBusy(true);
    setError(null);
    const draft: DateDraft = {
      title,
      date: day,
      time: shownTime,
      kind,
      icon,
      offsets,
      showOnHome,
    };
    const saved = await saveSpecialDate(spaceId, draft, existing?.id);
    if (saved.error !== null) {
      setBusy(false);
      return setError(saved.error);
    }
    done();
  }

  async function remove() {
    setConfirmDelete(false);
    if (!existing) return;
    setBusy(true);
    const result = await deleteSpecialDate(existing.id);
    if (result.error !== null) {
      setBusy(false);
      return setError(result.error);
    }
    done();
  }

  return (
    <WarmScreen>
      <KeyboardScreen
        style={styles.clear}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle
          title={t(existing ? 'ourDates.editTitle' : 'ourDates.new')}
          onBack={() => router.back()}
        />

        <Entrance>
          <WarmCard style={styles.card}>
            <View style={styles.icons}>
              {DATE_ICONS.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={t(`dates.icon.${option}`)}
                  accessibilityState={{ selected: icon === option }}
                  onPress={() => setIcon(option)}
                  style={[
                    styles.iconRing,
                    { backgroundColor: warm.iconDisc },
                    { borderColor: icon === option ? warm.accent : 'transparent' },
                    icon !== option && styles.unpicked,
                  ]}
                >
                  <IconCircle icon={option} size={icon === option ? 48 : 40} />
                </Pressable>
              ))}
            </View>

            <TextInput
              accessibilityLabel={t('dates.name')}
              value={title}
              onChangeText={(next) => setTitle(next.replace(/\n/g, ' '))}
              placeholder={t('ourDates.namePlaceholder')}
              placeholderTextColor={theme.textSecondary}
              maxLength={TITLE_MAX}
              multiline
              submitBehavior="blurAndSubmit"
              returnKeyType="done"
              selectionColor={warm.accent}
              style={[styles.name, { color: theme.text }]}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={dayLabel}
              onPress={() => setPicking(true)}
              style={[styles.day, { backgroundColor: warm.cardSelected }]}
            >
              <Icon name="calendar-heart" size={24} color={warm.accent} />
              <AppText variant="bodyStrong" color={day ? 'text' : 'textSecondary'}>
                {dayLabel}
              </AppText>
            </Pressable>

            <AppText
              variant={day ? 'display' : 'label'}
              accessibilityLiveRegion="polite"
              style={[styles.center, { color: warm.accent }]}
            >
              {result()}
            </AppText>

            {day ? (
              <View style={styles.stretch}>
                <SwitchRow
                  title={t(day < today ? 'ourDates.celebrateYearly' : 'ourDates.repeatYearly')}
                  value={yearly}
                  onValueChange={setYearly}
                />
              </View>
            ) : null}
          </WarmCard>
        </Entrance>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${reminderLine} ${t('ourDates.remindChange')}`}
          accessibilityState={{ expanded: editingReminders }}
          onPress={() => setEditingReminders(!editingReminders)}
          style={styles.remind}
        >
          <AppText variant="caption" color="textSecondary" style={styles.center}>
            {reminderLine}{' '}
            <AppText variant="caption" style={{ color: warm.accent }}>
              {t('ourDates.remindChange')}
            </AppText>
          </AppText>
        </Pressable>
        {editingReminders ? (
          <View style={styles.wrap}>
            {REMINDER_OFFSETS.map((offset) => (
              <Chip
                key={offset}
                label={t(`dates.offset.${offset}`)}
                selected={offsets.includes(offset)}
                onPress={() => setOffsets(toggleOffset(offsets, offset))}
              />
            ))}
          </View>
        ) : null}

        <SwitchRow
          title={t('dates.showOnHome')}
          subtitle={t('dates.showOnHomeHint')}
          value={showOnHome}
          onValueChange={setShowOnHome}
        />

        {error ? <Banner tone="error" message={error} /> : null}

        <WarmButton
          title={t(existing ? 'ourDates.saveChange' : 'ourDates.add')}
          loading={busy}
          onPress={save}
        />
        {existing ? (
          <Button
            title={t('dates.delete')}
            variant="ghost"
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}

        <DateTimeSheet
          visible={picking}
          mode={kind === 'together' ? 'date' : 'datetime'}
          timeOptional
          time={time}
          date={day ?? today}
          onDone={(picked) => {
            if (!picked.date) return;
            setError(null);
            setDay(picked.date);
            // The date-only sheet has no time to give back: keep the one already chosen.
            if (kind !== 'together') setTime(picked.time);
          }}
          onDismiss={() => setPicking(false)}
        />

        <Dialog
          visible={confirmDelete}
          title={t('dates.deleteTitle', { title: existing?.title ?? '' })}
          message={t('dates.deleteMessage')}
          onDismiss={() => setConfirmDelete(false)}
          actions={[
            { label: t('dates.delete'), variant: 'danger', onPress: remove },
            { label: t('common.cancel'), variant: 'ghost', onPress: () => setConfirmDelete(false) },
          ]}
        />
      </KeyboardScreen>
    </WarmScreen>
  );
}

/** A new date, or `dateId` changed. The form starts once the saved values are here. */
export function DateEditor({ spaceId, dateId }: { spaceId: string; dateId?: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  useCoupleRoom(spaceId);
  const { data, error, refetch } = useSpecialDates(spaceId);

  if (!dateId) return <DateCard spaceId={spaceId} />;
  const existing = data?.find((d) => d.id === dateId);
  if (existing) return <DateCard key={existing.id} spaceId={spaceId} existing={existing} />;

  return (
    <WarmScreen style={styles.missing}>
      {data || error ? (
        // Deleted by the partner, or not loaded.
        <EmptyState
          icon="calendar-heart"
          title={t('dates.loadFailed')}
          actionLabel={t(data ? 'common.back' : 'common.retry')}
          onAction={() => (data ? router.back() : void refetch())}
        />
      ) : (
        <ActivityIndicator color={theme.primary} />
      )}
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  card: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  icons: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  iconRing: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 56,
    borderWidth: 2,
    borderRadius: Radius.pill,
  },
  unpicked: { opacity: 0.6 },
  name: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: FontFamily.bold,
    fontSize: Typography.title.fontSize,
    paddingVertical: Spacing.one,
  },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: Sizes.field,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
  remind: { minHeight: 48, justifyContent: 'center' },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  missing: { flex: 1, justifyContent: 'center' },
});
