/** When neither has anything left: the letter, a date together, a picture, and goodbye. */
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { saveSpecialDate } from '@/features/dates/api';
import { addDays } from '@/features/dates/logic';
import { longDay } from '@/features/dates/format';
import { pickPhoto, takePhoto } from '@/features/room/media/pick-photo';
import { useTranslation } from '@/i18n';

import { addSitItem, editSitItem, newAttempt } from '../api';
import { laterCards } from '../logic';
import type { SitItem } from '../types';
import { DayPickerSheet } from './day-picker-sheet';
import { ItemCard } from './item-card';
import { OneLine } from './live-parts';

type Run = <T>(
  action: () => Promise<{ data: T; error: null } | { data: null; error: string }>,
) => Promise<boolean>;

function DateTogether({ spaceId, today }: { spaceId: string; today: string }) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [picking, setPicking] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(day: string) {
    setPicking(false);
    setBusy(true);
    setError(null);
    const result = await saveSpecialDate(spaceId, {
      title: title.trim() || t('sit.close.dateDefault'),
      date: day,
      time: null,
      kind: 'countdown',
      icon: 'heart',
      offsets: [0, 1],
      showOnHome: false,
    });
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    setSaved(day);
  }

  return (
    <Card style={styles.box}>
      <AppText variant="heading" style={styles.center}>
        {t('sit.close.dateAsk')}
      </AppText>
      {error ? <Banner tone="error" message={error} /> : null}
      {saved ? (
        <AppText style={styles.center}>{t('sit.close.dateSaved', { day: longDay(saved) })}</AppText>
      ) : (
        <>
          <TextField
            label={t('sit.close.dateWhat')}
            value={title}
            onChangeText={setTitle}
            maxLength={60}
          />
          <Button
            title={t('sit.close.datePick')}
            icon="calendar-heart-outline"
            variant="secondary"
            loading={busy}
            onPress={() => setPicking(true)}
          />
        </>
      )}
      <DayPickerSheet
        visible={picking}
        selected={addDays(today, 7)}
        today={today}
        title={t('sit.close.datePick')}
        confirm={t('sit.close.dateKeep')}
        onDismiss={() => setPicking(false)}
        onPick={(day) => void save(day)}
      />
    </Card>
  );
}

export function Closing({
  spaceId,
  today,
  items,
  busy,
  run,
  onBring,
  onEnd,
}: {
  spaceId: string;
  today: string;
  items: readonly SitItem[];
  busy: boolean;
  run: Run;
  onBring: (item: SitItem) => void;
  onEnd: () => void;
}) {
  const { t } = useTranslation();
  const [rewrite, setRewrite] = useState(false);
  const attempt = useRef(newAttempt());
  const letter = items.find((item) => item.slot === 'letter' && item.mine);
  const selfie = items.find((item) => item.slot === 'selfie');
  const later = laterCards(items);

  async function saveLetter(text: string) {
    const done = await run(() =>
      letter
        ? editSitItem(spaceId, letter.id, false, { text })
        : addSitItem(
            spaceId,
            { slot: 'letter', day: today, shared: false, value: { text } },
            attempt.current,
          ),
    );
    if (done) setRewrite(false);
  }

  async function picture(from: typeof takePhoto) {
    const photo = await from().catch(() => null);
    if (!photo) return;
    await run(() =>
      addSitItem(
        spaceId,
        { slot: 'selfie', day: today, shared: true, value: {}, photo },
        newAttempt(),
      ),
    );
  }

  return (
    <View style={styles.box}>
      {later.length ? (
        <>
          <AppText variant="heading">{t('sit.close.later')}</AppText>
          {later.map((item) => (
            <ItemCard key={item.id} spaceId={spaceId} item={item}>
              <Button
                title={t('sit.close.bring')}
                variant="secondary"
                onPress={() => onBring(item)}
              />
            </ItemCard>
          ))}
        </>
      ) : null}
      {letter && !rewrite ? (
        <Card style={styles.box}>
          <AppText variant="bodyStrong">{t('sit.close.letterSealed')}</AppText>
          <AppText>{letter.value?.text ?? ''}</AppText>
          <Button title={t('common.edit')} variant="ghost" onPress={() => setRewrite(true)} />
        </Card>
      ) : (
        <OneLine
          ask={t('sit.close.letterAsk')}
          hint={t('sit.close.letterHint')}
          confirm={t('sit.close.letterSeal')}
          initial={letter?.value?.text ?? ''}
          busy={busy}
          onSave={(text) => void saveLetter(text)}
        />
      )}
      <DateTogether spaceId={spaceId} today={today} />
      <Card style={styles.box}>
        <AppText variant="heading" style={styles.center}>
          {t('sit.close.pictureAsk')}
        </AppText>
        {selfie ? <ItemCard spaceId={spaceId} item={selfie} /> : null}
        <View style={styles.row}>
          <Button
            title={t('sit.add.camera')}
            icon="camera-outline"
            variant="secondary"
            loading={busy}
            onPress={() => void picture(takePhoto)}
          />
          <Button
            title={t('sit.add.gallery')}
            icon="image-outline"
            variant="secondary"
            onPress={() => void picture(pickPhoto)}
          />
        </View>
      </Card>
      <Button title={t('sit.close.end')} size="lg" loading={busy} onPress={onEnd} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
});
