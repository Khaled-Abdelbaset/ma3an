import { useState } from 'react';

import { SwitchRow, TextField } from '@/components/ui';
import { useTranslation, type MessageKey } from '@/i18n';

import { EMPTY_ANSWER, QUESTION_MAX_LENGTH, parseAnswer, type Answer } from '../logic';
import { AnswerFields } from './answer-fields';

export type NewLock = { question: string; answer: Answer };

/** The state of a question and answer being chosen, wherever one is. */
export function useNewLock() {
  const { t } = useTranslation();
  const [question, setQuestion] = useState('');
  const [fields, setFields] = useState(EMPTY_ANSWER);
  const [withTime, setWithTime] = useState(false);

  return {
    question,
    setQuestion,
    fields,
    setFields,
    withTime,
    setWithTime,
    /** What was chosen, or the message saying what is missing. */
    read(): NewLock | { error: string } {
      const answer = parseAnswer(fields, withTime);
      if (!question.trim()) return { error: t('roomLock.err.question') };
      if (!answer) return { error: t('roomLock.err.date') };
      return { question: question.trim(), answer };
    },
    clear() {
      setQuestion('');
      setFields(EMPTY_ANSWER);
      setWithTime(false);
    },
  };
}

type Props = {
  lock: ReturnType<typeof useNewLock>;
  questionLabel: MessageKey;
  answerLabel: MessageKey;
};

export function NewLockFields({ lock, questionLabel, answerLabel }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        label={t(questionLabel)}
        helper={t('roomLock.settings.questionHint')}
        value={lock.question}
        onChangeText={lock.setQuestion}
        maxLength={QUESTION_MAX_LENGTH}
      />
      <SwitchRow
        title={t('roomLock.settings.withTime')}
        value={lock.withTime}
        onValueChange={lock.setWithTime}
      />
      <AnswerFields
        label={t(answerLabel)}
        value={lock.fields}
        onChange={lock.setFields}
        withTime={lock.withTime}
      />
    </>
  );
}
