/** The sit-down's home: the drawing fills it; over it only the title, the days, the face. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, BottomSheet, Button, Icon, type IconName } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { addDays } from '@/features/dates/logic';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import { addSitItem, moveSitDay, newAttempt, setPromiseDone, startSit } from '../api';
import { FACE_EMOJI, faceLabel } from '../format';
import { daysBetween, monthDays } from '../logic';
import { FACES, type Face } from '../types';
import { useSitDown } from '../use-sit-down';
import { DayPickerSheet } from './day-picker-sheet';
import { ItemCard } from './item-card';
import { PromisesList } from './promises-list';
import { NIGHT, SitWorld } from './sit-world';

type Open = 'face' | 'day' | 'move' | 'promises' | 'letters' | null;

/** Whether I already said "same day" for this planned day, kept on this phone. */
function useConfirmed(key: string | null) {
  const [state, setState] = useState<{ key: string; yes: boolean } | null>(null);
  useEffect(() => {
    if (!key) return;
    void AsyncStorage.getItem(key).then((value) => setState({ key, yes: value === '1' }));
  }, [key]);
  return {
    asked: !!key && state?.key === key && !state.yes,
    confirm: () => {
      if (!key) return;
      setState({ key, yes: true });
      void AsyncStorage.setItem(key, '1');
    },
  };
}

function RoundButton({
  icon,
  label,
  onPress,
  main = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  main?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.round, main && styles.main]}
    >
      <Icon name={icon} size={main ? 30 : 24} color={main ? NIGHT.ink : NIGHT.text} />
    </Pressable>
  );
}

export function SitScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { partnerName, alone } = useCoupleRoom(spaceId);
  const sit = useSitDown(spaceId);
  const [open, setOpen] = useState<Open>(null);
  const faceAttempt = useRef(newAttempt());
  const go = (path: string) => router.push(`/spaces/${spaceId}/${path}` as Href);

  const data = sit.data;
  const cycle = data?.cycle ?? null;
  const today = sit.today;
  const left = cycle ? daysBetween(today, cycle.plannedDay) : null;
  const confirm = useConfirmed(
    cycle && !cycle.startedAt && left !== null && left > 0 && left <= 3
      ? `sit.confirmed.${cycle.id}.${cycle.plannedDay}`
      : null,
  );

  // The first visit asks for the title and the day.
  const needsSetup = !!data && !data.settings && !alone;
  useEffect(() => {
    if (needsSetup) go('room-sitdown-setup');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it becomes true
  }, [needsSetup]);

  const close = () => setOpen(null);
  const myFace = data?.items.find(
    (item) => item.mine && item.slot === 'face' && item.day === today,
  );
  const face = myFace?.value?.face;
  const promises = data?.promises ?? [];
  const letters = data?.letters ?? [];

  async function chooseFace(next: Face) {
    close();
    faceAttempt.current = newAttempt();
    await sit.run(() =>
      addSitItem(
        spaceId,
        { slot: 'face', day: today, shared: false, value: { face: next } },
        faceAttempt.current,
      ),
    );
  }

  async function start() {
    close();
    if (!cycle) return;
    if (cycle.startedAt || (await sit.run(() => startSit(cycle.id)))) {
      sit.remind();
      go('room-sitdown-live');
    }
  }

  const countdown =
    cycle === null || left === null
      ? ''
      : cycle.startedAt
        ? t('sit.main.running')
        : left > 0
          ? t('sit.main.left', { count: left })
          : left === 0
            ? t('sit.main.today')
            : t('sit.main.waiting');
  const due = !!cycle && (!!cycle.startedAt || (left !== null && left <= 0));
  const from = cycle ? toLocalDateString(new Date(cycle.createdAt)) : today;

  return (
    <View style={styles.screen}>
      <SitWorld
        days={monthDays(data?.items ?? [], from, today)}
        today={today}
        from={from}
        to={cycle?.plannedDay ?? addDays(from, 30)}
        onDay={(day) => go(`room-sitdown-day?day=${day}`)}
      />

      <View style={[styles.top, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={[styles.back, { top: insets.top + Spacing.two }]}
        >
          <Icon name="arrow-left" size={24} color={NIGHT.text} />
        </Pressable>
        <AppText variant="title" accessibilityRole="header" style={styles.text}>
          {data?.settings?.title ?? t('sit.title')}
        </AppText>
        {cycle ? (
          <Pressable accessibilityRole="button" onPress={() => setOpen('day')}>
            <AppText style={styles.text}>
              {`${countdown} · ${t('sit.main.dayOfMonth', {
                day: Number(cycle.plannedDay.slice(8)),
              })}`}
            </AppText>
          </Pressable>
        ) : null}
        {cycle ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={face ? t(faceLabel(face)) : t('sit.main.howWasToday')}
              onPress={() => setOpen('face')}
              style={styles.face}
            >
              {face ? (
                <AppText style={styles.faceEmoji}>{FACE_EMOJI[face]}</AppText>
              ) : (
                <Icon name="emoticon-happy-outline" size={30} color={NIGHT.text} />
              )}
            </Pressable>
            <AppText variant="caption" style={styles.text}>
              {t(face ? 'sit.main.faceKept' : 'sit.main.howWasToday')}
            </AppText>
          </>
        ) : null}
        {sit.loading ? <ActivityIndicator color={NIGHT.text} /> : null}
        {sit.error ? (
          <Pressable accessibilityRole="button" onPress={sit.reload}>
            <AppText style={styles.text}>{sit.error}</AppText>
          </Pressable>
        ) : null}
        {alone ? <AppText style={styles.text}>{t('sit.errNoPartner')}</AppText> : null}

        {confirm.asked && cycle ? (
          <View style={styles.ask}>
            <AppText style={styles.text}>{t('sit.main.sameDay')}</AppText>
            <View style={styles.row}>
              <Button title={t('sit.main.sameDayYes')} onPress={confirm.confirm} />
              <Button
                title={t('sit.main.otherDay')}
                variant="secondary"
                onPress={() => setOpen('move')}
              />
            </View>
          </View>
        ) : null}
        {due ? (
          <Button
            title={t(cycle?.startedAt ? 'sit.main.join' : 'sit.main.start', {
              title: data?.settings?.title ?? t('sit.title'),
            })}
            size="lg"
            loading={sit.busy}
            onPress={() => void start()}
          />
        ) : null}
        <View style={styles.row}>
          {promises.length ? (
            <Button
              title={t('sit.main.promises')}
              icon="hand-heart-outline"
              variant="secondary"
              onPress={() => setOpen('promises')}
            />
          ) : null}
          {letters.length ? (
            <Button
              title={t('sit.main.letters')}
              icon="email-open-heart-outline"
              variant="secondary"
              onPress={() => setOpen('letters')}
            />
          ) : null}
        </View>
      </View>

      <View style={[styles.bar, { bottom: insets.bottom + Spacing.three }]}>
        <RoundButton
          icon="book-open-page-variant-outline"
          label={t('sit.past.title')}
          onPress={() => go('room-sitdown-past')}
        />
        {cycle ? (
          <RoundButton
            main
            icon="plus"
            label={t('sit.add.title')}
            onPress={() => go('room-sitdown-add')}
          />
        ) : null}
        <RoundButton
          icon="format-list-bulleted"
          label={t('sit.mine.title')}
          onPress={() => go('room-sitdown-day?day=all')}
        />
        <RoundButton
          icon="tune-variant"
          label={t('sit.main.settings')}
          onPress={() => go('room-sitdown-setup')}
        />
      </View>

      <BottomSheet
        visible={open === 'face'}
        onDismiss={close}
        accessibilityLabel={t('sit.main.howWasToday')}
      >
        <AppText variant="heading" style={styles.center}>
          {t('sit.main.howWasToday')}
        </AppText>
        <AppText color="textSecondary" style={styles.center}>
          {t('sit.main.facePrivate')}
        </AppText>
        <View style={styles.row}>
          {FACES.map((value) => (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={t(faceLabel(value))}
              accessibilityState={{ selected: face === value }}
              onPress={() => void chooseFace(value)}
              style={styles.pickFace}
            >
              <AppText style={styles.faceEmoji}>{FACE_EMOJI[value]}</AppText>
              <AppText variant="caption">{t(faceLabel(value))}</AppText>
            </Pressable>
          ))}
        </View>
      </BottomSheet>

      <BottomSheet visible={open === 'day'} onDismiss={close}>
        <AppText variant="heading" style={styles.center}>
          {cycle ? `${t('sit.main.dayOfMonth', { day: Number(cycle.plannedDay.slice(8)) })}` : ''}
        </AppText>
        <AppText color="textSecondary" style={styles.center}>
          {countdown}
        </AppText>
        <Button
          title={t(cycle?.startedAt ? 'sit.main.join' : 'sit.main.startNow', {
            title: data?.settings?.title ?? t('sit.title'),
          })}
          onPress={() => void start()}
        />
        {cycle?.startedAt ? null : (
          <Button
            title={t('sit.main.otherDay')}
            variant="secondary"
            onPress={() => setOpen('move')}
          />
        )}
      </BottomSheet>

      {cycle ? (
        <DayPickerSheet
          visible={open === 'move'}
          selected={cycle.plannedDay}
          today={today}
          title={t('sit.main.otherDay')}
          confirm={t('sit.main.move')}
          busy={sit.busy}
          onDismiss={close}
          onPick={(day) => {
            close();
            void sit.run(() => moveSitDay(cycle.id, day)).then((done) => done && sit.remind());
          }}
        />
      ) : null}

      <BottomSheet visible={open === 'promises'} onDismiss={close}>
        <AppText variant="heading" style={styles.center}>
          {t('sit.main.promises')}
        </AppText>
        <PromisesList
          promises={promises}
          userId={data?.userId ?? ''}
          partnerName={partnerName}
          onDone={(promise, done) =>
            void sit.run(() => setPromiseDone(promise.id, done)).then(() => sit.remind())
          }
        />
      </BottomSheet>

      <BottomSheet visible={open === 'letters'} onDismiss={close}>
        <AppText variant="heading" style={styles.center}>
          {t('sit.main.letters')}
        </AppText>
        {letters.map((letter) => (
          <ItemCard
            key={letter.id}
            spaceId={spaceId}
            item={letter}
            who={letter.mine ? t('sit.promise.me') : partnerName}
          />
        ))}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NIGHT.top },
  top: { alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.four },
  back: { position: 'absolute', start: Spacing.three, padding: Spacing.two },
  text: { color: NIGHT.text, textAlign: 'center' },
  center: { textAlign: 'center' },
  face: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: NIGHT.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceEmoji: { fontSize: 28, lineHeight: 38 },
  pickFace: { alignItems: 'center', padding: Spacing.two, minWidth: 64 },
  ask: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: 18,
    backgroundColor: NIGHT.soft,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
  bar: {
    position: 'absolute',
    start: 0,
    end: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.four,
  },
  round: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(40, 24, 52, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { width: 68, height: 68, borderRadius: 34, backgroundColor: NIGHT.warm },
});
