import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Chip,
  Dialog,
  EmptyState,
  Icon,
  KeyboardScreen,
  ListRow,
  ScreenHeader,
  SwitchRow,
  TextField,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { requestReminderSync } from '@/features/reminders/sync';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

import { deleteSpecialDate, saveSpecialDate, type DateDraft } from '../api';
import { ICON_NAME } from '../format';
import {
  DATE_ICONS,
  DATE_KINDS,
  DEFAULT_OFFSETS,
  REMINDER_OFFSETS,
  TITLE_MAX,
  dayProblem,
  toggleOffset,
  type DateKind,
  type SpecialDate,
} from '../logic';
import { useLocalDay, useSpecialDates } from '../use-dates';
import { DayPicker } from './day-picker';

const STEPS = ['kind', 'name', 'day', 'remind'] as const;

const KIND_ICON = {
  countdown: 'timer-sand',
  anniversary: 'cake-variant',
  together: 'heart',
} as const;

/** One question per screen. A change opens at the name, and can be saved from any step. */
function Steps({ spaceId, existing }: { spaceId: string; existing?: SpecialDate }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const { t } = useTranslation();
  const today = useLocalDay();
  const userId = useSession().session?.user.id ?? '';

  const [step, setStep] = useState(existing ? 1 : 0);
  const [kind, setKind] = useState<DateKind>(existing?.kind ?? 'countdown');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? 'heart');
  const [day, setDay] = useState<string | null>(existing?.date ?? null);
  const [time, setTime] = useState(existing?.time ?? null);
  const [offsets, setOffsets] = useState(existing?.offsets ?? DEFAULT_OFFSETS);
  const [showOnHome, setShowOnHome] = useState(existing?.showOnHome ?? false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = STEPS[step];

  function back() {
    setError(null);
    if (step === 0) router.back();
    else setStep(step - 1);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setError(null);
      setStep(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  /** What is missing on one step, or null. A passed countdown may still be renamed. */
  function problem(at: (typeof STEPS)[number]): string | null {
    if (at === 'name' && !title.trim()) return t('dates.errTitle');
    if (at === 'day' && !(existing && existing.date === day && existing.kind === kind)) {
      const wrong = dayProblem(kind, day, today);
      if (wrong) return t(`dates.errDay.${wrong}`);
    }
    return null;
  }

  function next() {
    const wrong = problem(current);
    setError(wrong);
    if (!wrong) setStep(step + 1);
  }

  function done() {
    // Leave first: after a delete the refetch would show this screen without its date.
    router.back();
    void client.invalidateQueries({ queryKey: queryKeys.roomDates(userId, spaceId) });
    // Reminders change with the date, and a first one may still need the permission.
    requestReminderSync({ askAgain: offsets.length > 0 });
  }

  async function save() {
    for (const at of ['name', 'day'] as const) {
      const wrong = problem(at);
      if (wrong) {
        setStep(STEPS.indexOf(at));
        return setError(wrong);
      }
    }
    if (!day) return;
    setBusy(true);
    setError(null);
    const draft: DateDraft = {
      title,
      date: day,
      // Days are what "days together" counts.
      time: kind === 'together' ? null : time,
      kind,
      icon,
      offsets,
      showOnHome,
    };
    const result = await saveSpecialDate(spaceId, draft, existing?.id);
    if (result.error !== null) {
      setBusy(false);
      return setError(result.error);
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

  const question =
    current === 'kind'
      ? t('dates.kindQuestion')
      : current === 'name'
        ? t('dates.nameQuestion')
        : current === 'day'
          ? t(`dates.when.${kind}`)
          : t('dates.remindQuestion');

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('dates.step', { n: step + 1, total: STEPS.length })} onBack={back} />
      <AppText variant="title" accessibilityRole="header">
        {question}
      </AppText>

      {current === 'kind'
        ? DATE_KINDS.map((option) => (
            <ListRow
              key={option}
              accent="couple"
              title={t(`dates.kind.${option}`)}
              subtitle={t(`dates.kindHint.${option}`)}
              leading={<Icon name={KIND_ICON[option]} size={28} color="coupleText" />}
              onPress={() => {
                setKind(option);
                setError(null);
                setStep(1);
              }}
            />
          ))
        : null}

      {current === 'name' ? (
        <>
          <TextField
            label={t('dates.name')}
            value={title}
            onChangeText={setTitle}
            maxLength={TITLE_MAX}
          />
          <View style={styles.wrap}>
            {DATE_ICONS.map((option) => (
              <Chip
                key={option}
                label={t(`dates.icon.${option}`)}
                icon={ICON_NAME[option]}
                selected={icon === option}
                onPress={() => setIcon(option)}
              />
            ))}
          </View>
        </>
      ) : null}

      {current === 'day' ? (
        <DayPicker
          kind={kind}
          value={day}
          time={time}
          today={today}
          onChange={(nextDay, nextTime) => {
            setDay(nextDay);
            setTime(nextTime);
          }}
        />
      ) : null}

      {current === 'remind' ? (
        <>
          <AppText color="textSecondary">{t('dates.remindHint')}</AppText>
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
          <SwitchRow
            title={t('dates.showOnHome')}
            subtitle={t('dates.showOnHomeHint')}
            value={showOnHome}
            onValueChange={setShowOnHome}
          />
        </>
      ) : null}

      {error ? <Banner tone="error" message={error} /> : null}

      {current === 'remind' ? (
        <Button title={t('common.save')} size="lg" fullWidth loading={busy} onPress={save} />
      ) : current !== 'kind' ? (
        <>
          <Button title={t('dates.next')} size="lg" fullWidth onPress={next} />
          {existing ? (
            <Button
              title={t('common.save')}
              variant="secondary"
              fullWidth
              loading={busy}
              onPress={save}
            />
          ) : null}
        </>
      ) : null}
      {existing ? (
        <Button title={t('dates.delete')} variant="ghost" onPress={() => setConfirmDelete(true)} />
      ) : null}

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
  );
}

/** A new date, or `dateId` changed. The form starts once the saved values are here. */
export function DateEditor({ spaceId, dateId }: { spaceId: string; dateId?: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  useCoupleRoom(spaceId);
  const { data, error, refetch } = useSpecialDates(spaceId);

  if (!dateId) return <Steps spaceId={spaceId} />;
  const existing = data?.find((d) => d.id === dateId);
  if (existing) return <Steps key={existing.id} spaceId={spaceId} existing={existing} />;

  return (
    <View style={[styles.missing, { backgroundColor: theme.background }]}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  missing: { flex: 1, justifyContent: 'center' },
});
