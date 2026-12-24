import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  SegmentedControl,
  Stepper,
  TextField,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { newClientId, withMessage } from '@/features/room/logic';
import type { History } from '@/features/room/types';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/query/keys';

import { sendSecret } from '../api';
import { SECRET_MAX, TIMER_DEFAULT, TIMER_MAX, TIMER_MIN } from '../logic';
import { Envelope } from './envelope';

type Props = {
  spaceId: string;
  visible: boolean;
  partnerName: string;
  onClose: () => void;
};

/** MA3-11 (SM1): writing a secret: the words, how it disappears, and what that cannot stop. */
export function SecretComposer({ spaceId, visible, partnerName, onClose }: Props) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'once' | 'timer'>('once');
  const [seconds, setSeconds] = useState(TIMER_DEFAULT);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Kept across a retry of the same words, so a lost answer cannot send them twice.
  const clientId = useRef<string | null>(null);

  function change<T>(set: (value: T) => void, value: T) {
    clientId.current = null;
    set(value);
  }

  async function send() {
    if (sending || text.trim() === '') return;
    setSending(true);
    setError(null);
    clientId.current ??= newClientId();
    const result = await sendSecret(
      spaceId,
      clientId.current,
      text,
      mode === 'timer' ? seconds : null,
    );
    setSending(false);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    clientId.current = null;
    setText('');
    client.setQueryData<History>(queryKeys.roomMessages(userId, spaceId), (data) =>
      data ? withMessage(data, result.data, true) : data,
    );
    onClose();
  }

  return (
    <BottomSheet visible={visible} onDismiss={onClose} accessibilityLabel={t('secret.title')}>
      <View style={styles.box}>
        <View style={styles.head}>
          <Envelope width={96} />
          <AppText variant="heading" accessibilityRole="header">
            {t('secret.writeTitle', { name: partnerName })}
          </AppText>
        </View>
        <TextField
          label={t('secret.inputLabel')}
          value={text}
          onChangeText={(value) => change(setText, value)}
          multiline
          maxLength={SECRET_MAX}
          autoComplete="off"
          importantForAutofill="no"
        />
        <SegmentedControl
          accessibilityLabel={t('secret.modeLabel')}
          options={[
            { value: 'once', label: t('secret.mode.once') },
            { value: 'timer', label: t('secret.mode.timer') },
          ]}
          value={mode}
          onChange={(value) => change(setMode, value)}
        />
        {mode === 'timer' ? (
          <Stepper
            decrementLabel={t('secret.less')}
            incrementLabel={t('secret.more')}
            canDecrement={seconds > TIMER_MIN}
            canIncrement={seconds < TIMER_MAX}
            onDecrement={() => change(setSeconds, seconds - 1)}
            onIncrement={() => change(setSeconds, seconds + 1)}
          >
            <AppText variant="heading">{t('secret.seconds', { n: formatNumber(seconds) })}</AppText>
          </Stepper>
        ) : null}
        <AppText variant="caption" color="textSecondary">
          {t('secret.honest')}
        </AppText>
        {error ? <Banner tone="error" message={error} /> : null}
        <Button
          title={t('secret.send')}
          icon="email-seal-outline"
          fullWidth
          loading={sending}
          disabled={text.trim() === ''}
          onPress={() => void send()}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.snug },
  head: { alignItems: 'center', gap: Spacing.two },
});
