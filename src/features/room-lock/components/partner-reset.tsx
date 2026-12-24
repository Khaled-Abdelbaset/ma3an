import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { resetPartnerLock } from '../api';
import type { AnsweredLock } from '../unlock';
import { NewLockFields, useNewLock } from './new-lock-fields';

/** My partner said they forgot: I choose a new question and answer for the Room. */
export function PartnerReset({
  spaceId,
  onDone,
}: {
  spaceId: string;
  onDone: (lock: AnsweredLock) => void;
}) {
  const { t } = useTranslation();
  const lock = useNewLock();
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const chosen = lock.read();
    if ('error' in chosen) return setError(chosen.error);
    setBusy(true);
    setError(null);
    const result = await resetPartnerLock(spaceId, chosen.question, chosen.answer);
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    onDone({ question: chosen.question, hasTime: !!chosen.answer.time });
  }

  return (
    <View style={styles.wrap}>
      <Banner tone="warning" message={t('roomLock.partnerAsked')} />
      {choosing ? (
        <>
          <NewLockFields
            lock={lock}
            questionLabel="roomLock.settings.newQuestion"
            answerLabel="roomLock.settings.newAnswer"
          />
          {error ? <Banner tone="error" message={error} /> : null}
          <Button title={t('common.save')} loading={busy} onPress={save} />
          <Button title={t('common.cancel')} variant="ghost" onPress={() => setChoosing(false)} />
        </>
      ) : (
        <Button title={t('roomLock.reset')} variant="secondary" onPress={() => setChoosing(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: Spacing.two } });
