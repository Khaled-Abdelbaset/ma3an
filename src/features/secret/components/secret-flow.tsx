import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Candle,
  Entrance,
  KeyboardScreen,
  OptionRow,
  PaperField,
  Stepper,
  WarmButton,
  WarmScreen,
  WarmTitle,
  WaxSeal,
} from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { StickerArt } from '@/features/room/components/sticker-art';
import { StickerTray } from '@/features/room/components/sticker-tray';
import { newClientId } from '@/features/room/logic';
import { StickerSpace } from '@/features/room/stickers/space-context';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { haptic, spring, useMotion } from '@/lib/motion';

import { sendSecret, sendStickerSecret, sendVoiceSecret } from '../api';
import {
  hasContent,
  OPENS_MAX,
  OPENS_MIN,
  SECRET_MAX,
  TIMER_DEFAULT,
  TIMER_MAX,
  TIMER_MIN,
} from '../logic';
import { Envelope } from './envelope';
import { ENVELOPE_ART } from './envelope-art';
import { VoiceRecord, type SecretVoice } from './voice-record';

type Step = 'kind' | 'write' | 'sticker' | 'vanish' | 'record' | 'sent';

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

/**
 * MA3-11 (SM1): words, a sticker or voice; then what it says; then how it vanishes; then sealed.
 * A voice has no timer, which would cut it off. What is being sent lives only in this screen.
 */
export function SecretFlow({ spaceId, partnerName, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('kind');
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<SecretVoice | null>(null);
  const [sticker, setSticker] = useState<string | null>(null);
  const userId = useSession().session?.user.id ?? '';
  const [mode, setMode] = useState<'once' | 'timer' | 'opens'>('once');
  const [opens, setOpens] = useState(OPENS_MIN);
  const [seconds, setSeconds] = useState(TIMER_DEFAULT);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Kept across a retry of the same words, so a lost answer cannot send them twice.
  const id = useRef<string | null>(null);

  const change = useCallback(<T,>(set: (value: T) => void, value: T) => {
    id.current = null;
    setError(null);
    set(value);
  }, []);
  const changeVoice = useCallback((value: SecretVoice | null) => change(setVoice, value), [change]);

  const back = useCallback(() => {
    if (sending) return;
    setError(null);
    if (step === 'vanish') setStep(voice ? 'record' : sticker ? 'sticker' : 'write');
    else if (step === 'write' || step === 'sticker' || step === 'record') setStep('kind');
    else onClose();
  }, [sending, step, sticker, voice, onClose]);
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
    if (step === 'write' || step === 'record') {
      // A timer chosen for words before is not kept for a voice.
      if (step === 'record' && mode === 'timer') setMode('once');
      setStep('vanish');
      return;
    }
    setSending(true);
    setError(null);
    id.current ??= newClientId();
    const timer = mode === 'timer' ? seconds : null;
    const times = mode === 'opens' ? opens : 1;
    const result = voice
      ? await sendVoiceSecret(spaceId, id.current, voice.audio, voice.durationMs, times)
      : sticker
        ? await sendStickerSecret(spaceId, id.current, sticker, timer, times)
        : await sendSecret(spaceId, id.current, text, timer, times);
    setSending(false);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    setText('');
    setVoice(null);
    setSticker(null);
    setStep('sent');
  }

  const footerButton =
    step === 'sent' ? (
      <WarmButton title={t('secret.done')} onPress={onClose} />
    ) : step === 'kind' ? null : step === 'vanish' ? (
      <View style={styles.seal}>
        <WaxSeal
          source={ENVELOPE_ART.seal}
          label={t('secret.send')}
          disabled={!hasContent(step, voice !== null, sticker !== null, text)}
          loading={sending}
          onDone={() => void next()}
        />
        <AppText variant="caption" color="textSecondary" style={styles.text}>
          {t('secret.holdToSend')}
        </AppText>
      </View>
    ) : (
      <WarmButton
        title={t('later.continue')}
        disabled={!hasContent(step, voice !== null, sticker !== null, text)}
        onPress={() => void next()}
      />
    );

  // The question of this step is the title; what it belongs to sits under it.
  const title =
    step === 'write'
      ? t('secret.writeTitle', { name: partnerName })
      : step === 'sticker'
        ? t('secret.sticker.title', { name: partnerName })
        : step === 'record'
          ? t('secret.voice.title', { name: partnerName })
          : step === 'vanish'
            ? t('secret.modeLabel')
            : t('secret.kind.title', { name: partnerName });
  const header = (
    <WarmTitle
      title={title}
      subtitle={
        step === 'kind'
          ? t('secret.title')
          : t('later.stepOf', { step: step === 'vanish' ? 2 : 1, total: 2 })
      }
      onBack={back}
    />
  );

  // The sticker panel scrolls itself, so it cannot sit inside the scrolling screen.
  if (step === 'sticker') {
    return (
      <WarmScreen
        style={[
          styles.picker,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom },
        ]}
      >
        <View style={styles.pickerTop}>{header}</View>
        <StickerSpace.Provider value={spaceId}>
          <StickerTray
            picking
            userId={userId}
            onSend={(picked) => {
              change(setSticker, picked);
              setStep('vanish');
            }}
            onClose={back}
          />
        </StickerSpace.Provider>
      </WarmScreen>
    );
  }

  return (
    <WarmScreen>
      <KeyboardScreen
        style={styles.clear}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.two }]}
        footer={
          <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.two }]}>
            {error ? <Banner tone="error" message={error} /> : null}
            {footerButton}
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
              {mode === 'opens'
                ? t('secret.sentOpens', { name: partnerName, n: formatNumber(opens) })
                : t('secret.sentMessage', { name: partnerName })}
            </AppText>
          </View>
        ) : (
          <>
            {header}
            {step === 'vanish' ? null : <Candle />}
          </>
        )}

        {step === 'kind' ? (
          <>
            <Entrance index={0}>
              <OptionRow
                icon="pencil-outline"
                title={t('secret.kind.text')}
                detail={t('secret.kind.textHint')}
                onPress={() => {
                  setSticker(null);
                  setVoice(null);
                  change(setStep, 'write');
                }}
              />
            </Entrance>
            <Entrance index={1}>
              <OptionRow
                icon="sticker-emoji"
                title={t('secret.kind.sticker')}
                detail={t('secret.kind.stickerHint')}
                onPress={() => {
                  setText('');
                  setVoice(null);
                  change(setStep, 'sticker');
                }}
              />
            </Entrance>
            <Entrance index={2}>
              <OptionRow
                icon="microphone"
                title={t('secret.kind.voice')}
                detail={t('secret.kind.voiceHint')}
                onPress={() => {
                  setSticker(null);
                  change(setStep, 'record');
                }}
              />
            </Entrance>
          </>
        ) : null}

        {step === 'record' ? (
          <>
            <VoiceRecord value={voice} onChange={changeVoice} />
            <AppText variant="caption" color="textSecondary" style={styles.text}>
              {t('secret.voice.honest')}
            </AppText>
          </>
        ) : null}

        {step === 'write' ? (
          <Entrance>
            <PaperField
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
          </Entrance>
        ) : null}

        {step === 'vanish' ? (
          <>
            {sticker ? (
              <View style={styles.preview}>
                <StickerSpace.Provider value={spaceId}>
                  <StickerArt id={sticker} size={128} />
                </StickerSpace.Provider>
                <AppText variant="caption" color="textSecondary" style={styles.text}>
                  {t('secret.sticker.stays')}
                </AppText>
              </View>
            ) : null}
            <OptionRow
              icon="eye-outline"
              title={t('secret.mode.once')}
              detail={t('secret.mode.onceHint')}
              selected={mode === 'once'}
              onPress={() => change(setMode, 'once')}
            />
            {voice ? null : (
              <OptionRow
                icon="timer-sand"
                title={t('secret.mode.timer')}
                detail={t('secret.mode.timerHint')}
                selected={mode === 'timer'}
                onPress={() => change(setMode, 'timer')}
              />
            )}
            <OptionRow
              icon="repeat"
              title={t('secret.mode.opens')}
              detail={t('secret.mode.opensHint')}
              selected={mode === 'opens'}
              onPress={() => change(setMode, 'opens')}
            />
            {mode === 'opens' ? (
              <Stepper
                decrementLabel={t('secret.opensLess')}
                incrementLabel={t('secret.opensMore')}
                canDecrement={opens > OPENS_MIN}
                canIncrement={opens < OPENS_MAX}
                onDecrement={() => change(setOpens, opens - 1)}
                onIncrement={() => change(setOpens, opens + 1)}
              >
                <AppText variant="heading">{t('secret.opens', { count: opens })}</AppText>
              </Stepper>
            ) : null}
            {mode === 'timer' ? (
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
            <AppText variant="caption" color="textSecondary" style={styles.text}>
              {t('secret.honest')}
            </AppText>
          </>
        ) : null}
      </KeyboardScreen>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: Spacing.three, gap: Spacing.three },
  clear: { backgroundColor: 'transparent' },
  seal: { alignItems: 'center', gap: Spacing.one },
  footer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Spacing.two },
  sent: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  text: { textAlign: 'center' },
  preview: { alignItems: 'center', gap: Spacing.one },
  picker: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  pickerTop: { paddingHorizontal: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.two },
});
