import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Chip,
  KeyboardScreen,
  ScreenHeader,
  TextField,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatClockTime, toLocalDateString } from '@/lib/date';

import { dayLabel } from '../../day-label';
import { MESSAGE_MAX } from '../../logic';
import { saveScheduled } from '../api';
import {
  describeMoment,
  describeRepeat,
  firstSend,
  quickChoices,
  STEPS,
  stepError,
  toggleDay,
  toInstant,
  toTime,
  type Draft,
} from '../logic';
import { Choice } from './choice';

type Props = {
  spaceId: string;
  scheduleId: string;
  editing: boolean;
  initial: Draft;
  partnerName: string;
  onClose: () => void;
  onSaved: () => void;
};

const IDEAS = [
  'later.write.ideaMorning',
  'later.write.ideaMiss',
  'later.write.ideaProud',
] as const satisfies readonly MessageKey[];

/** Week days from Saturday, as the Egyptian week runs. */
const WEEK = [6, 0, 1, 2, 3, 4, 5];

type Picking = 'date' | 'time' | 'until' | null;

/** MS7: the words, the moment, how often, then a look before saving. */
export function ScheduleFlow({
  spaceId,
  scheduleId,
  editing,
  initial,
  partnerName,
  onClose,
  onSaved,
}: Props) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { clock } = useTimeFormat();
  const [draft, setDraft] = useState(initial);
  const [index, setIndex] = useState(0);
  const [custom, setCustom] = useState(editing);
  const [picking, setPicking] = useState<Picking>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const step = STEPS[index];
  const change = (changes: Partial<Draft>) => {
    setError(null);
    setDraft((d) => ({ ...d, ...changes }));
  };

  const back = useCallback(() => {
    setError(null);
    if (index === 0) onClose();
    else setIndex(index - 1);
  }, [index, onClose]);
  // The phone's back button goes one question back, not out of the whole thing.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  async function next() {
    const problem = stepError(step, draft);
    if (problem) return setError(t(problem));
    setError(null);
    if (step !== 'review') return setIndex(index + 1);
    setBusy(true);
    const result = await saveScheduled(spaceId, scheduleId, draft, editing);
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    onSaved();
  }

  const quick = quickChoices();
  const at = draft.date && draft.time ? toInstant(draft.date, draft.time) : null;
  const first = firstSend(draft);
  const isQuick = (date: string, time: string) =>
    !custom && draft.date === date && draft.time === time;

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: Spacing.four },
      ]}
      footer={
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.two }]}>
          {error ? <Banner tone="error" message={error} /> : null}
          <Button
            title={t(
              step !== 'review'
                ? 'later.continue'
                : editing
                  ? 'later.review.saveEdit'
                  : 'later.review.save',
            )}
            size="lg"
            fullWidth
            loading={busy}
            onPress={() => void next()}
          />
        </View>
      }
    >
      <ScreenHeader
        title={t('later.title')}
        subtitle={t('later.stepOf', { step: index + 1, total: STEPS.length })}
        onBack={back}
      />

      {step === 'write' ? (
        <>
          <AppText variant="title">{t('later.write.title', { name: partnerName })}</AppText>
          <TextField
            label={t('later.write.label')}
            placeholder={t('later.write.placeholder')}
            value={draft.body}
            onChangeText={(body) => change({ body })}
            multiline
            autoFocus={!initial.body}
            maxLength={MESSAGE_MAX}
          />
          <View style={styles.chips}>
            {IDEAS.map((key) => (
              <Chip key={key} label={t(key)} onPress={() => change({ body: t(key) })} />
            ))}
          </View>
        </>
      ) : null}

      {step === 'when' ? (
        <>
          <AppText variant="title">{t('later.when.title')}</AppText>
          {quick.map((choice) => (
            <Choice
              key={choice.id}
              icon={choice.id === 'tonight' ? 'weather-night' : 'weather-sunset-up'}
              title={t(`later.when.${choice.id}`)}
              detail={formatClockTime(toInstant(choice.date, choice.time))}
              selected={isQuick(choice.date, choice.time)}
              onPress={() => {
                setCustom(false);
                change({ date: choice.date, time: choice.time });
              }}
            />
          ))}
          <Choice
            icon="calendar-heart"
            title={t('later.when.pick')}
            selected={custom}
            onPress={() => setCustom(true)}
          />
          {custom ? (
            <View style={styles.chips}>
              <Button
                title={draft.date ? dayLabel(draft.date) : t('later.when.chooseDate')}
                variant="outline"
                icon="calendar"
                onPress={() => setPicking('date')}
              />
              <Button
                title={
                  draft.time
                    ? formatClockTime(toInstant(toLocalDateString(), draft.time))
                    : t('later.when.chooseTime')
                }
                variant="outline"
                icon="clock-outline"
                onPress={() => setPicking('time')}
              />
            </View>
          ) : null}
        </>
      ) : null}

      {step === 'repeat' ? (
        <>
          <AppText variant="title">{t('later.repeat.title')}</AppText>
          {(['none', 'daily', 'weekly'] as const).map((repeat) => (
            <Choice
              key={repeat}
              icon={
                repeat === 'none'
                  ? 'email-outline'
                  : repeat === 'daily'
                    ? 'repeat'
                    : 'calendar-week'
              }
              title={t(`later.repeat.${repeat === 'none' ? 'once' : repeat}`)}
              selected={draft.repeat === repeat}
              onPress={() =>
                change({ repeat, ...(repeat === 'none' ? { until: null, weekdays: [] } : {}) })
              }
            />
          ))}
          {draft.repeat === 'weekly' ? (
            <View style={styles.chips}>
              {WEEK.map((day) => (
                <Chip
                  key={day}
                  label={t(`todayUi.day.long.${day}` as MessageKey)}
                  selected={draft.weekdays.includes(day)}
                  onPress={() => change({ weekdays: toggleDay(draft.weekdays, day) })}
                />
              ))}
            </View>
          ) : null}
          {draft.repeat !== 'none' ? (
            <View style={styles.chips}>
              <Chip
                label={t('later.repeat.forever')}
                selected={draft.until === null}
                onPress={() => change({ until: null })}
              />
              <Chip
                label={draft.until ? dayLabel(draft.until) : t('later.repeat.endOn')}
                selected={draft.until !== null}
                onPress={() => setPicking('until')}
              />
            </View>
          ) : null}
        </>
      ) : null}

      {step === 'review' ? (
        <>
          <AppText variant="title">{t('later.review.title')}</AppText>
          <View style={[styles.bubble, { backgroundColor: theme.coupleSoft }]}>
            <AppText>{draft.body.trim()}</AppText>
          </View>
          <AppText variant="bodyStrong">{t('later.review.to', { name: partnerName })}</AppText>
          {first ? (
            <AppText color="coupleText">
              {t('later.next', { moment: describeMoment(first) })}
            </AppText>
          ) : null}
          <AppText color="textSecondary">
            {describeRepeat(draft.repeat, draft.weekdays, draft.until)}
          </AppText>
        </>
      ) : null}

      {picking ? (
        <DateTimePicker
          mode={picking === 'time' ? 'time' : 'date'}
          presentation="dialog"
          value={
            picking === 'until' && draft.until
              ? toInstant(draft.until, '12:00')
              : (at ?? (draft.date ? toInstant(draft.date, '12:00') : new Date()))
          }
          minimumDate={picking === 'time' ? undefined : new Date()}
          is24Hour={clock === '24h'}
          accentColor={theme.primary}
          themeVariant={scheme}
          onValueChange={(_event, date) => {
            const which = picking;
            setPicking(null);
            if (which === 'time') change({ time: toTime(date) });
            else if (which === 'until') change({ until: toLocalDateString(date) });
            else change({ date: toLocalDateString(date) });
          }}
          onDismiss={() => setPicking(null)}
        />
      ) : null}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  footer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  bubble: { alignSelf: 'flex-end', padding: Spacing.three, borderRadius: Radius.lg },
});
