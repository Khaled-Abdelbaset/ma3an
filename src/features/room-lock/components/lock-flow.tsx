import { useState } from 'react';

import { Banner, Button, GuidedStep, Icon, ListRow, TextField } from '@/components/ui';
import { useTranslation, type MessageKey } from '@/i18n';

import { checkLock, resetPartnerLock, setLock } from '../api';
import {
  EMPTY_ANSWER,
  QUESTION_MAX_LENGTH,
  lockSteps,
  parseAnswer,
  type LockEdit,
  type TryResult,
} from '../logic';
import type { AnsweredLock } from '../unlock';
import { AnswerFields } from './answer-fields';

const SUGGESTIONS: MessageKey[] = [
  'roomLock.flow.firstMeeting',
  'roomLock.flow.firstCall',
  'roomLock.flow.engagement',
];

type Props = {
  spaceId: string;
  edit: LockEdit;
  /** The lock being changed. */
  lock: AnsweredLock & { hasLock: boolean };
  onClose: () => void;
  onSaved: (lock: AnsweredLock) => void;
};

/** MA3-322: changes the date lock one question at a time. */
export function LockFlow({ spaceId, edit, lock, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const [steps] = useState(() => lockSteps(edit, lock.hasLock));
  const [index, setIndex] = useState(0);
  const [current, setCurrent] = useState(EMPTY_ANSWER);
  const [question, setQuestion] = useState(edit === 'answer' ? lock.question : '');
  const [writing, setWriting] = useState(false);
  const [next, setNext] = useState(EMPTY_ANSWER);
  const [withTime, setWithTime] = useState(lock.hasTime);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const step = steps[index];
  const title = t('roomLock.title');

  function goTo(to: number) {
    setError(null);
    setIndex(to);
  }

  function back() {
    if (busy) return;
    if (step === 'question' && writing) return setWriting(false);
    if (index === 0) return onClose();
    goTo(index - 1);
  }

  const wrong = (result: TryResult) =>
    result.waitSeconds > 0
      ? t('roomLock.wait', { count: Math.ceil(result.waitSeconds / 60) })
      : t('roomLock.wrong', { count: result.triesLeft });

  async function remember() {
    const answer = parseAnswer(current, lock.hasTime);
    if (!answer) return setError(t('roomLock.err.date'));
    setBusy(true);
    setError(null);
    const result = await checkLock(spaceId, answer);
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    if (!result.data.ok) {
      setCurrent(EMPTY_ANSWER);
      return setError(wrong(result.data));
    }
    goTo(index + 1);
  }

  function choose(text: string) {
    setQuestion(text);
    goTo(index + 1);
  }

  async function save() {
    const answer = parseAnswer(next, withTime);
    if (!answer) return setError(t('roomLock.err.date'));
    const chosen = { question: question.trim(), hasTime: withTime };
    setBusy(true);
    setError(null);
    if (edit === 'reset') {
      const result = await resetPartnerLock(spaceId, chosen.question, answer);
      setBusy(false);
      if (result.error !== null) return setError(result.error);
      return onSaved(chosen);
    }
    const before = steps.includes('current') ? parseAnswer(current, lock.hasTime) : null;
    const result = await setLock(spaceId, chosen.question, answer, before);
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    if (!result.data.ok) {
      // The other phone changed the date in the meantime.
      setCurrent(EMPTY_ANSWER);
      setIndex(0);
      return setError(wrong(result.data));
    }
    onSaved(chosen);
  }

  const problem = error ? <Banner tone="error" message={error} /> : null;

  if (step === 'current') {
    return (
      <GuidedStep
        title={title}
        icon="heart-outline"
        heading={t('roomLock.flow.remember')}
        hint={lock.question}
        onBack={back}
      >
        <AnswerFields
          label={t(lock.hasTime ? 'roomLock.answerWithTime' : 'roomLock.answer')}
          value={current}
          onChange={setCurrent}
          withTime={lock.hasTime}
        />
        {problem}
        <Button
          title={t('roomLock.flow.next')}
          fullWidth
          size="lg"
          loading={busy}
          onPress={remember}
        />
      </GuidedStep>
    );
  }

  if (step === 'question') {
    return (
      <GuidedStep
        title={title}
        icon="chat-question-outline"
        heading={t('roomLock.flow.pickQuestion')}
        hint={t('roomLock.flow.pickQuestionHint')}
        onBack={back}
      >
        {writing ? (
          <>
            <TextField
              label={t('roomLock.settings.question')}
              value={question}
              onChangeText={setQuestion}
              maxLength={QUESTION_MAX_LENGTH}
              autoFocus
            />
            {problem}
            <Button
              title={t('roomLock.flow.next')}
              fullWidth
              size="lg"
              onPress={() =>
                question.trim() ? goTo(index + 1) : setError(t('roomLock.err.question'))
              }
            />
          </>
        ) : (
          <>
            {SUGGESTIONS.map((key) => (
              <ListRow
                key={key}
                leading={<Icon name="heart-outline" color="coupleText" />}
                title={t(key)}
                onPress={() => choose(t(key))}
              />
            ))}
            <ListRow
              leading={<Icon name="pencil-outline" color="coupleText" />}
              title={t('roomLock.flow.ownQuestion')}
              onPress={() => {
                setQuestion('');
                setError(null);
                setWriting(true);
              }}
            />
          </>
        )}
      </GuidedStep>
    );
  }

  return (
    <GuidedStep
      title={title}
      icon="calendar-heart"
      heading={t('roomLock.flow.pickDate')}
      hint={question}
      onBack={back}
    >
      <AnswerFields
        label={t(withTime ? 'roomLock.answerWithTime' : 'roomLock.answer')}
        value={next}
        onChange={setNext}
        withTime={withTime}
      />
      <Button
        title={t(withTime ? 'roomLock.flow.noTime' : 'roomLock.flow.addTime')}
        icon="clock-outline"
        variant="ghost"
        onPress={() => setWithTime(!withTime)}
      />
      {problem}
      <Button
        title={t('roomLock.flow.keep')}
        icon="lock-outline"
        fullWidth
        size="lg"
        loading={busy}
        onPress={save}
      />
    </GuidedStep>
  );
}
