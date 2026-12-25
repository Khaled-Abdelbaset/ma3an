import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Icon, KeyboardScreen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { LeaveRoom } from '@/features/room/components/leave-room';
import { useTranslation } from '@/i18n';

import { checkLock, requestLockReset } from '../api';
import { EMPTY_ANSWER, parseAnswer, secondsLeft, type LockState } from '../logic';
import { unlocks, type AnsweredLock } from '../unlock';
import { AnswerFields } from './answer-fields';
import { PartnerReset } from './partner-reset';

type Props = {
  spaceId: string;
  state: LockState;
  /** When `state` arrived, to count its wait down. */
  receivedAt: number;
  onUnlocked: (lock: AnsweredLock) => void;
  onChanged: () => void;
};

/** Seconds left of a wait, ticking once a second while there is one. */
function useCountdown(waitSeconds: number, receivedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  const left = secondsLeft(waitSeconds, receivedAt, Math.max(now, receivedAt));
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [left, now]);
  return left;
}

/** What stands in for any Room screen until the question is answered. */
export function LockScreen({ spaceId, state, receivedAt, onUnlocked, onChanged }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const [fields, setFields] = useState(EMPTY_ANSWER);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const wait = useCountdown(state.waitSeconds, receivedAt);

  async function submit() {
    const answer = parseAnswer(fields, state.hasTime);
    if (!answer) {
      setMessage(t('roomLock.err.date'));
      return;
    }
    setBusy(true);
    setMessage(null);
    const result = await checkLock(spaceId, answer);
    setBusy(false);
    if (result.error !== null) setMessage(result.error);
    else if (result.data.ok) return onUnlocked(state);
    else if (result.data.waitSeconds === 0)
      setMessage(t('roomLock.wrong', { count: result.data.triesLeft }));
    setFields(EMPTY_ANSWER);
    onChanged();
  }

  async function forgot() {
    setBusy(true);
    setMessage(null);
    const result = await requestLockReset(spaceId);
    setBusy(false);
    if (result.error !== null) setMessage(result.error);
    onChanged();
  }

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('roomLock.title')} onBack={() => router.back()} />
      <View style={styles.hero}>
        <Icon name="lock-outline" size={40} color="coupleText" />
        <AppText variant="heading" style={styles.question}>
          {state.question || t('keys.roomLocked')}
        </AppText>
      </View>

      {state.partnerAskedReset ? (
        // Whoever just chose the new answer is in.
        <PartnerReset
          spaceId={spaceId}
          state={state}
          onDone={(lock) => {
            unlocks.unlock(userId, spaceId, lock);
            // Reads the new lock at once, so the next change to it is noticed.
            onChanged();
          }}
        />
      ) : null}

      {wait > 0 ? (
        <Banner tone="warning" message={t('roomLock.wait', { count: Math.ceil(wait / 60) })} />
      ) : (
        <>
          <AnswerFields
            label={t(state.hasTime ? 'roomLock.answerWithTime' : 'roomLock.answer')}
            value={fields}
            onChange={setFields}
            withTime={state.hasTime}
          />
          {message ? <Banner tone="error" message={message} /> : null}
          <Button title={t('roomLock.open')} fullWidth size="lg" loading={busy} onPress={submit} />
        </>
      )}

      {state.iAskedReset ? (
        <Banner tone="info" message={t('roomLock.asked')} />
      ) : state.hasPartner ? (
        <Button title={t('roomLock.forgot')} variant="ghost" disabled={busy} onPress={forgot} />
      ) : (
        // Alone there is nobody to reset it, so leaving must not need the answer.
        <LeaveRoom spaceId={spaceId} alone />
      )}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  hero: { alignItems: 'center', gap: Spacing.two },
  question: { textAlign: 'center' },
});
