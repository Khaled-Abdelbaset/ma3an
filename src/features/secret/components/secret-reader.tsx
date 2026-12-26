import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AppText, Banner, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { closeSecret, openSecret } from '../api';
import { opensLeft, showForMs, type Secret } from '../logic';
import { forgetOpening, openIdOf } from '../open-requests';
import { allowCapture, blockCapture } from '../protection';
import { useChime } from '../use-chime';
import { Dissolve } from './dissolve';
import { Hearts } from './hearts';
import { HoldSeal } from './hold-seal';
import { OpeningEnvelope } from './opening-envelope';
import { StickerReveal } from './sticker-reveal';
import { TimerRing } from './timer-ring';
import { VoiceKeepsake } from './voice-keepsake';

/** A timed sticker whose picture has not arrived by now starts its countdown anyway. */
const PICTURE_WAIT_MS = 4000;

type Props = {
  secret: Secret;
  senderName: string;
  /** It was opened elsewhere or taken back while this envelope was on screen. */
  onGone: () => void;
  onClose: () => void;
};

/**
 * `sealed` until the server hands the words over, `opening` while the envelope plays, `reading`
 * from when the words are fully visible (the timer starts here), `ending` while they dissolve.
 * A voice has no envelope: it goes straight to `reading` when its play button is tapped.
 */
type Phase = 'sealed' | 'opening' | 'reading' | 'ending';

/**
 * MA3-11 (SM1, SM2): one secret, opened. The words live only in this component's state, never in
 * a cache or on disk, and are dropped when it closes, when the timer ends and when the app leaves
 * the front. Screen capture is blocked for as long as this is on screen.
 */
export function SecretReader({ secret, senderName, onGone, onClose }: Props) {
  const { id, seconds } = secret;
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const chime = useChime();
  /** Null until the block was tried: nothing opens before that. */
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('sealed');
  const [body, setBody] = useState<string | null>(null);
  const [voice, setVoice] = useState<{ audio: string; durationMs: number } | null>(null);
  const isVoice = secret.kind === 'voice';
  const isSticker = secret.kind === 'sticker';
  const several = (secret.max_opens ?? 1) > 1;
  /** Opens left after this one, fixed when the reader came up. */
  const [after] = useState(() => Math.max(0, opensLeft(secret) - 1));
  /** A sticker's picture may still be downloading: the countdown waits for it. */
  const [pictured, setPictured] = useState(false);
  const picture = useCallback(() => setPictured(true), []);
  const [ms, setMs] = useState(0);
  const [words] = useState(() => new Animated.Value(0));
  /** What the server still allows, and when it said so. */
  const allowed = useRef({ ms: 0, at: 0 });
  const alive = useRef(true);
  const busy = useRef(false);
  /** Opened and not yet closed on the server. */
  const unclosed = useRef(false);

  const wipe = useCallback(() => {
    if (!unclosed.current) return;
    unclosed.current = false;
    void closeSecret(id);
  }, [id]);

  useEffect(() => {
    alive.current = true;
    void blockCapture().then((ok) => {
      if (alive.current) setBlocked(ok);
    });
    return () => {
      alive.current = false;
      wipe();
      void allowCapture();
    };
  }, [wipe]);

  // Leaving the app ends it at once.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') onClose();
    });
    return () => sub.remove();
  }, [onClose]);

  const finish = useCallback(() => {
    wipe();
    setPhase('ending');
  }, [wipe]);

  useEffect(() => {
    if (!isSticker || phase !== 'reading') return;
    const timer = setTimeout(picture, PICTURE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [isSticker, phase, picture]);

  const open = phase !== 'sealed';
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (open) finish();
      else onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, finish, onClose]);

  async function ask() {
    if (busy.current || open) return;
    busy.current = true;
    setAsking(true);
    setProblem(null);
    const result = await openSecret(id, openIdOf(id), isSticker, several);
    busy.current = false;
    // Closed meanwhile: the words were never shown, so the same request may ask again.
    if (!alive.current) return;
    setAsking(false);
    if (result.error !== null) {
      setProblem(result.error);
      return;
    }
    forgetOpening(id);
    const { status, body: text, audio, duration_ms: length } = result.data;
    if (status !== 'open' || (text === null && audio === null)) {
      onGone();
      return;
    }
    unclosed.current = true;
    allowed.current = { ms: result.data.remaining_ms ?? 0, at: Date.now() };
    setBody(text);
    if (audio !== null) {
      // The tap was on play: nothing comes between it and the voice.
      setVoice({ audio, durationMs: length ?? 0 });
      setPhase('reading');
      return;
    }
    setPhase('opening');
    chime();
  }

  const opened = useCallback(() => {
    setMs(showForMs(seconds, allowed.current.ms, Date.now() - allowed.current.at));
    // Closed with the back button before the words were there: stay closed.
    setPhase((now) => (now === 'opening' ? 'reading' : now));
  }, [seconds]);

  // The notes around the envelope go as soon as it opens.
  const notes = open ? styles.unseen : null;

  const rule = several
    ? t('secret.rule.opens', { n: formatNumber(after), name: senderName })
    : isVoice
      ? t('secret.rule.voice', { name: senderName })
      : seconds === null
        ? t('secret.rule.once', { name: senderName })
        : t('secret.rule.timer', { n: formatNumber(seconds), name: senderName });
  const blockNote = t(blocked === false ? 'secret.notBlocked' : 'secret.blocked');

  if (isVoice) {
    return (
      <View style={styles.flex}>
        <View style={styles.flex}>
          {open ? <Hearts /> : null}
          <Dissolve gone={phase === 'ending'} onGone={onClose}>
            <ScrollView contentContainerStyle={styles.middle}>
              <VoiceKeepsake
                senderName={senderName}
                voice={voice}
                loading={asking}
                disabled={blocked === null}
                onOpen={() => void ask()}
                onEnd={finish}
              />
              <View style={styles.notes}>
                <AppText variant="caption" color="textSecondary" style={styles.text}>
                  {rule}
                </AppText>
                <AppText variant="caption" color="textSecondary" style={styles.text}>
                  {blockNote}
                </AppText>
                {problem ? <Banner tone="error" message={problem} /> : null}
              </View>
            </ScrollView>
          </Dissolve>
        </View>
        {open ? (
          <Button
            title={t('secret.close')}
            variant="secondary"
            size="lg"
            fullWidth
            disabled={phase === 'ending'}
            onPress={finish}
          />
        ) : (
          <Button title={t('secret.notNow')} variant="ghost" fullWidth onPress={onClose} />
        )}
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <View style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.middle}
          pointerEvents={open ? 'none' : 'auto'}
          importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
        >
          <View style={[styles.notes, notes]}>
            <AppText variant="title" accessibilityRole="header" style={styles.text}>
              {t('secret.justForYou')}
            </AppText>
            <AppText color="textSecondary" style={styles.text}>
              {t('secret.fromName', { name: senderName })}
            </AppText>
          </View>
          <OpeningEnvelope
            width={Math.min(300, width * 0.72)}
            opening={open}
            words={words}
            onOpened={opened}
            seal={<HoldSeal disabled={blocked === null} onOpen={() => void ask()} />}
          />
          <View style={[styles.notes, notes]}>
            <AppText variant="bodyStrong" accessibilityLiveRegion="polite" style={styles.text}>
              {t(asking ? 'secret.opening' : 'secret.hold')}
            </AppText>
            <AppText variant="caption" color="textSecondary" style={styles.text}>
              {rule}
            </AppText>
            <AppText variant="caption" color="textSecondary" style={styles.text}>
              {blockNote}
            </AppText>
            {problem ? <Banner tone="error" message={problem} /> : null}
          </View>
        </ScrollView>

        {/* Under the words, so a heart never covers one. */}
        {open ? <Hearts /> : null}
        {body !== null ? (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: words }]}>
            <View style={styles.clock}>
              {/* View once has a limit too, but it is only a backstop: no countdown for it. */}
              {seconds !== null && phase === 'reading' && (!isSticker || pictured) ? (
                <TimerRing ms={ms} onEnd={finish} />
              ) : null}
            </View>
            <Dissolve gone={phase === 'ending'} onGone={onClose}>
              <ScrollView contentContainerStyle={styles.body}>
                {isSticker ? (
                  <View style={styles.listen}>
                    <AppText variant="title" style={styles.text}>
                      {t('secret.sticker.from', { name: senderName })}
                    </AppText>
                    <StickerReveal
                      id={body}
                      size={Math.min(240, width * 0.64)}
                      play={phase !== 'opening'}
                      onReady={picture}
                    />
                  </View>
                ) : (
                  <AppText
                    variant={body.length > 160 ? 'heading' : 'title'}
                    maxFontSizeMultiplier={1.6}
                    style={styles.text}
                  >
                    {body}
                  </AppText>
                )}
              </ScrollView>
            </Dissolve>
          </Animated.View>
        ) : null}
      </View>

      {open ? (
        <Button
          title={t('secret.close')}
          variant="secondary"
          size="lg"
          fullWidth
          disabled={phase === 'ending'}
          onPress={finish}
        />
      ) : (
        <Button
          title={t(problem ? 'common.retry' : 'secret.openNow')}
          variant="secondary"
          size="lg"
          fullWidth
          loading={asking}
          disabled={blocked === null}
          onPress={() => void ask()}
        />
      )}
      {/* Keeps its place once open, so the envelope does not jump as it starts to move. */}
      <View
        style={notes}
        pointerEvents={open ? 'none' : 'auto'}
        importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
      >
        <Button title={t('secret.notNow')} variant="ghost" fullWidth onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: Spacing.two },
  middle: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.five,
    paddingVertical: Spacing.three,
  },
  notes: { alignItems: 'center', gap: Spacing.one },
  unseen: { opacity: 0 },
  clock: { alignItems: 'center', height: 56 },
  body: { flexGrow: 1, justifyContent: 'center', paddingVertical: Spacing.three },
  text: { textAlign: 'center' },
  listen: { alignItems: 'center', gap: Spacing.four },
});
