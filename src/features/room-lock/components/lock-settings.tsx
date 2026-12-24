import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, KeyboardScreen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTranslation } from '@/i18n';

import { setLock } from '../api';
import { EMPTY_ANSWER, parseAnswer, type LockState } from '../logic';
import { useLockState } from '../use-lock-state';
import { unlocks } from '../unlock';
import { AnswerFields } from './answer-fields';
import { NewLockFields, useNewLock } from './new-lock-fields';
import { PartnerReset } from './partner-reset';

/** The Room settings: change the question with the current answer. `children` follow it. */
export function LockSettings({ spaceId, children }: { spaceId: string; children?: ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const state = useLockState(spaceId, { poll: false });
  const data = state.data;

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('roomSettings.title')} onBack={() => router.back()} />
      <AppText variant="heading" accessibilityRole="header">
        {t('roomLock.title')}
      </AppText>
      <AppText color="textSecondary">{t('roomLock.settings.intro')}</AppText>
      {state.error ? <Banner tone="error" message={state.error.message} /> : null}
      {data?.partnerAskedReset ? (
        <PartnerReset spaceId={spaceId} onDone={() => void state.refetch()} />
      ) : null}
      {data ? (
        <LockForm spaceId={spaceId} state={data} onSaved={() => void state.refetch()} />
      ) : null}
      {children}
    </KeyboardScreen>
  );
}

function LockForm({
  spaceId,
  state,
  onSaved,
}: {
  spaceId: string;
  state: LockState;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const [current, setCurrent] = useState(EMPTY_ANSWER);
  const lock = useNewLock();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaved(false);
    const before = state.hasLock ? parseAnswer(current, state.hasTime) : null;
    const chosen = lock.read();
    if ('error' in chosen) return setError(chosen.error);
    if (state.hasLock && !before) return setError(t('roomLock.err.date'));
    setBusy(true);
    setError(null);
    const result = await setLock(spaceId, chosen.question, chosen.answer, before);
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    if (!result.data.ok) {
      setCurrent(EMPTY_ANSWER);
      setError(
        result.data.waitSeconds > 0
          ? t('roomLock.wait', { count: Math.ceil(result.data.waitSeconds / 60) })
          : t('roomLock.wrong', { count: result.data.triesLeft }),
      );
      return;
    }
    // Whoever just chose the answer is not asked for it again today.
    unlocks.unlock(userId, spaceId, { question: chosen.question, hasTime: !!chosen.answer.time });
    setCurrent(EMPTY_ANSWER);
    lock.clear();
    setSaved(true);
    onSaved();
  }

  return (
    <>
      {state.hasLock ? (
        <>
          <Banner tone="info" message={t('roomLock.settings.on', { question: state.question })} />
          <AnswerFields
            label={t('roomLock.settings.current')}
            value={current}
            onChange={setCurrent}
            withTime={state.hasTime}
          />
        </>
      ) : null}
      <NewLockFields
        lock={lock}
        questionLabel={
          state.hasLock ? 'roomLock.settings.newQuestion' : 'roomLock.settings.question'
        }
        answerLabel={state.hasLock ? 'roomLock.settings.newAnswer' : 'roomLock.settings.answer'}
      />
      {error ? <Banner tone="error" message={error} /> : null}
      {saved ? <Banner tone="success" message={t('roomLock.settings.saved')} /> : null}
      <Button title={t('common.save')} fullWidth size="lg" loading={busy} onPress={save} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
});
