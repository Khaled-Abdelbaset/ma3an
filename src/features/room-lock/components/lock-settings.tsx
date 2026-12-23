import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  KeyboardScreen,
  ScreenHeader,
  SwitchRow,
  TextField,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTranslation } from '@/i18n';

import { setLock } from '../api';
import { EMPTY_ANSWER, QUESTION_MAX_LENGTH, parseAnswer, type LockState } from '../logic';
import { unlock } from '../unlock-store';
import { useLockState } from '../use-lock-state';
import { AnswerFields } from './answer-fields';
import { PartnerReset } from './partner-reset';

/** Set the Room's question and answer, or change them with the current answer. */
export function LockSettings({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const state = useLockState(spaceId, true);
  const data = state.data;

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('roomLock.title')} onBack={() => router.back()} />
      <AppText color="textSecondary">{t('roomLock.settings.intro')}</AppText>
      {state.error ? <Banner tone="error" message={state.error.message} /> : null}
      {data?.partnerAskedReset ? (
        <PartnerReset spaceId={spaceId} onDone={() => void state.refetch()} />
      ) : null}
      {!data ? null : data.hasLock || (data.isCreator && data.hasPartner) ? (
        <LockForm spaceId={spaceId} state={data} onSaved={() => void state.refetch()} />
      ) : (
        <Banner
          tone="info"
          message={t(data.hasPartner ? 'roomLock.settings.creatorOnly' : 'roomLock.err.noPartner')}
        />
      )}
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
  const [question, setQuestion] = useState('');
  const [next, setNext] = useState(EMPTY_ANSWER);
  const [withTime, setWithTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaved(false);
    const before = state.hasLock ? parseAnswer(current, state.hasTime) : null;
    const after = parseAnswer(next, withTime);
    if (!question.trim()) return setError(t('roomLock.err.question'));
    if (!after || (state.hasLock && !before)) return setError(t('roomLock.err.date'));
    setBusy(true);
    setError(null);
    const result = await setLock(spaceId, question, after, before);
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
    // Whoever just chose the answer is not asked for it again.
    unlock(userId, spaceId);
    setCurrent(EMPTY_ANSWER);
    setNext(EMPTY_ANSWER);
    setQuestion('');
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
      <TextField
        label={t(state.hasLock ? 'roomLock.settings.newQuestion' : 'roomLock.settings.question')}
        helper={t('roomLock.settings.questionHint')}
        value={question}
        onChangeText={setQuestion}
        maxLength={QUESTION_MAX_LENGTH}
      />
      <SwitchRow
        title={t('roomLock.settings.withTime')}
        value={withTime}
        onValueChange={setWithTime}
      />
      <AnswerFields
        label={t(state.hasLock ? 'roomLock.settings.newAnswer' : 'roomLock.settings.answer')}
        value={next}
        onChange={setNext}
        withTime={withTime}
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
