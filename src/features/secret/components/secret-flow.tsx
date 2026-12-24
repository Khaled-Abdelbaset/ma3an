import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  KeyboardScreen,
  ScreenHeader,
  Stepper,
  TextField,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { newClientId } from '@/features/room/logic';
import { Choice } from '@/features/room/scheduled/components/choice';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { haptic, spring, useMotion } from '@/lib/motion';

import { sendSecret } from '../api';
import { SECRET_MAX, TIMER_DEFAULT, TIMER_MAX, TIMER_MIN } from '../logic';
import { Envelope } from './envelope';

type Step = 'write' | 'vanish' | 'sent';

type Props = { spaceId: string; partnerName: string; onClose: () => void };

/** The seal pressed onto the envelope once the secret is on its way. */
function Stamped() {
  const { policy } = useMotion();
  const [scale] = useState(() => new Animated.Value(1.3));
  useEffect(() => {
    haptic.heavy();
    if (!policy.transforms) scale.setValue(1);
    else Animated.spring(scale, { toValue: 1, ...spring.bouncy, useNativeDriver: true }).start();
  }, [policy.transforms, scale]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Envelope width={200} />
    </Animated.View>
  );
}

/** MA3-11 (SM1): the words, how they vanish, then sealed. The words live only in this screen. */
export function SecretFlow({ spaceId, partnerName, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('write');
  const [text, setText] = useState('');
  const [timed, setTimed] = useState(false);
  const [seconds, setSeconds] = useState(TIMER_DEFAULT);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Kept across a retry of the same words, so a lost answer cannot send them twice.
  const id = useRef<string | null>(null);

  function change<T>(set: (value: T) => void, value: T) {
    id.current = null;
    setError(null);
    set(value);
  }

  const back = useCallback(() => {
    if (sending) return;
    setError(null);
    if (step === 'vanish') setStep('write');
    else onClose();
  }, [sending, step, onClose]);
  // The phone's back button goes one question back, not out of the whole thing.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  async function next() {
    if (sending) return;
    if (step === 'write') {
      setStep('vanish');
      return;
    }
    setSending(true);
    setError(null);
    id.current ??= newClientId();
    const result = await sendSecret(spaceId, id.current, text, timed ? seconds : null);
    setSending(false);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    setText('');
    setStep('sent');
  }

  return (
    <KeyboardScreen
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.two }]}
      footer={
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.two }]}>
          {error ? <Banner tone="error" message={error} /> : null}
          {step === 'sent' ? (
            <Button title={t('secret.done')} size="lg" fullWidth onPress={onClose} />
          ) : (
            <Button
              title={t(step === 'write' ? 'later.continue' : 'secret.send')}
              icon={step === 'write' ? undefined : 'email-seal-outline'}
              size="lg"
              fullWidth
              loading={sending}
              disabled={text.trim() === ''}
              onPress={() => void next()}
            />
          )}
        </View>
      }
    >
      {step === 'sent' ? (
        <View style={styles.sent}>
          <Stamped />
          <AppText variant="title" accessibilityRole="header" style={styles.text}>
            {t('secret.sentTitle')}
          </AppText>
          <AppText color="textSecondary" style={styles.text}>
            {t('secret.sentMessage', { name: partnerName })}
          </AppText>
        </View>
      ) : (
        <ScreenHeader
          title={t('secret.title')}
          subtitle={t('later.stepOf', { step: step === 'write' ? 1 : 2, total: 2 })}
          onBack={back}
        />
      )}

      {step === 'write' ? (
        <>
          <AppText variant="title">{t('secret.writeTitle', { name: partnerName })}</AppText>
          <TextField
            label={t('secret.inputLabel')}
            placeholder={t('secret.placeholder')}
            value={text}
            onChangeText={(value) => change(setText, value)}
            multiline
            autoFocus
            maxLength={SECRET_MAX}
            autoComplete="off"
            importantForAutofill="no"
          />
        </>
      ) : null}

      {step === 'vanish' ? (
        <>
          <AppText variant="title">{t('secret.modeLabel')}</AppText>
          <Choice
            icon="eye-outline"
            title={t('secret.mode.once')}
            detail={t('secret.mode.onceHint')}
            selected={!timed}
            onPress={() => change(setTimed, false)}
          />
          <Choice
            icon="timer-sand"
            title={t('secret.mode.timer')}
            detail={t('secret.mode.timerHint')}
            selected={timed}
            onPress={() => change(setTimed, true)}
          />
          {timed ? (
            <Stepper
              decrementLabel={t('secret.less')}
              incrementLabel={t('secret.more')}
              canDecrement={seconds > TIMER_MIN}
              canIncrement={seconds < TIMER_MAX}
              onDecrement={() => change(setSeconds, seconds - 1)}
              onIncrement={() => change(setSeconds, seconds + 1)}
            >
              <AppText variant="heading">
                {t('secret.seconds', { n: formatNumber(seconds) })}
              </AppText>
            </Stepper>
          ) : null}
          <AppText variant="caption" color="textSecondary">
            {t('secret.honest')}
          </AppText>
        </>
      ) : null}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: Spacing.three, gap: Spacing.three },
  footer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Spacing.two },
  sent: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  text: { textAlign: 'center' },
});
