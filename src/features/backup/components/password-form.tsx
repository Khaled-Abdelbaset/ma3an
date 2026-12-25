import { useState } from 'react';

import { Button, TextField, type ButtonProps } from '@/components/ui';
import { useTranslation } from '@/i18n/use-translation';

import { MIN_PASSWORD } from '../engine';

export type PasswordFormProps = {
  /** A new password is typed twice; an existing one once. */
  confirm: boolean;
  action: string;
  variant?: ButtonProps['variant'];
  busy?: boolean;
  onSubmit: (password: string) => void;
};

/** The backup password. It is never stored or sent: it only unlocks the backup's key. */
export function PasswordForm({ confirm, action, variant, busy, onSubmit }: PasswordFormProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [tried, setTried] = useState(false);

  const short = confirm && password.length < MIN_PASSWORD;
  const different = confirm && password !== again;

  function submit() {
    setTried(true);
    if (!password || short || different) return;
    onSubmit(password);
    setPassword('');
    setAgain('');
    setTried(false);
  }

  return (
    <>
      <TextField
        label={t('backup.password.label')}
        secureTextEntry
        autoCapitalize="none"
        value={password}
        onChangeText={setPassword}
        helper={confirm ? t('backup.password.rule', { n: MIN_PASSWORD }) : undefined}
        error={tried && short ? t('backup.password.rule', { n: MIN_PASSWORD }) : undefined}
      />
      {confirm ? (
        <TextField
          label={t('backup.password.again')}
          secureTextEntry
          autoCapitalize="none"
          value={again}
          onChangeText={setAgain}
          error={tried && different ? t('backup.password.mismatch') : undefined}
        />
      ) : null}
      <Button
        title={action}
        variant={variant}
        loading={busy}
        disabled={!password}
        onPress={submit}
      />
    </>
  );
}
