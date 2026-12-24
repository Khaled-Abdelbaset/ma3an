import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { closeSecret, openSecret } from '../api';
import { showForMs } from '../logic';
import { allowCapture, blockCapture } from '../protection';
import { Dissolve } from './dissolve';
import { Envelope } from './envelope';
import { HoldSeal } from './hold-seal';
import { TimerRing } from './timer-ring';

type Props = {
  messageId: string;
  /** Null = view once. */
  seconds: number | null;
  partnerName: string;
  /** Identifies this app's request, so a lost answer can be asked for again. */
  openId: string;
  /** The text reached the screen: it must not be asked for again. */
  onShown: () => void;
  onClose: () => void;
};

/**
 * MA3-11 (SM1, SM2): one secret, over the chat. The text lives only in this component's state,
 * never in a cache or on disk, and is dropped when it closes, when the timer ends and when the
 * app leaves the front. Screen capture is blocked for as long as this is on screen.
 */
export function SecretReader({ messageId, seconds, partnerName, openId, onShown, onClose }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  /** Null until the block was tried: nothing opens before that. */
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [opening, setOpening] = useState(false);
  const [shown, setShown] = useState<{ body: string; ms: number } | null>(null);
  const [ending, setEnding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const alive = useRef(true);
  const busy = useRef(false);
  /** Shown and not yet closed on the server. */
  const unclosed = useRef(false);

  const close = useCallback(() => {
    if (!unclosed.current) return;
    unclosed.current = false;
    void closeSecret(messageId);
  }, [messageId]);

  useEffect(() => {
    alive.current = true;
    void blockCapture().then((ok) => {
      if (alive.current) setBlocked(ok);
    });
    return () => {
      alive.current = false;
      close();
      void allowCapture();
    };
  }, [close]);

  // Leaving the app ends it at once.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') onClose();
    });
    return () => sub.remove();
  }, [onClose]);

  const finish = useCallback(() => {
    close();
    setEnding(true);
  }, [close]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (shown) finish();
      else onClose();
      return true;
    });
    return () => sub.remove();
  }, [shown, finish, onClose]);

  async function open() {
    if (busy.current) return;
    busy.current = true;
    setOpening(true);
    setProblem(null);
    const result = await openSecret(messageId, openId);
    busy.current = false;
    if (!alive.current) return;
    setOpening(false);
    if (result.error !== null) {
      setProblem(result.error);
      return;
    }
    const { status, body, remaining_ms } = result.data;
    if (status !== 'open' || body === null) {
      setGone(t(status === 'already_opened' ? 'secret.alreadyOpened' : 'secret.gone'));
      return;
    }
    unclosed.current = true;
    onShown();
    setShown({ body, ms: showForMs(seconds, remaining_ms ?? 0) });
  }

  return (
    <View
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top + Spacing.three,
          paddingBottom: insets.bottom + Spacing.three,
        },
      ]}
    >
      <View style={styles.column}>
        {shown ? (
          <>
            <View style={styles.top}>
              <Envelope width={72} open />
              {/* View once has a limit too, but it is only a backstop: no countdown for it. */}
              {seconds !== null && !ending ? <TimerRing ms={shown.ms} onEnd={finish} /> : null}
            </View>
            <Dissolve gone={ending} onGone={onClose}>
              <ScrollView contentContainerStyle={styles.body}>
                <AppText variant="heading" style={styles.text}>
                  {shown.body}
                </AppText>
              </ScrollView>
            </Dissolve>
            <Button
              title={t('secret.close')}
              variant="secondary"
              fullWidth
              disabled={ending}
              onPress={finish}
            />
          </>
        ) : gone ? (
          <>
            <View style={styles.middle}>
              <Envelope width={180} open />
              <AppText variant="heading" style={styles.text}>
                {gone}
              </AppText>
            </View>
            <Button title={t('secret.close')} fullWidth onPress={onClose} />
          </>
        ) : (
          <>
            <View style={styles.middle}>
              <Envelope width={180} seal={false} />
              <AppText variant="heading" accessibilityRole="header" style={styles.text}>
                {t('secret.fromName', { name: partnerName })}
              </AppText>
              <AppText variant="body" color="textSecondary" style={styles.text}>
                {seconds === null
                  ? t('secret.rule.once', { name: partnerName })
                  : t('secret.rule.timer', { n: seconds, name: partnerName })}
              </AppText>
              <HoldSeal disabled={blocked === null || opening} onOpen={() => void open()} />
              <AppText variant="label" color="textSecondary">
                {t(opening ? 'secret.opening' : 'secret.hold')}
              </AppText>
              {problem ? <Banner tone="error" message={problem} /> : null}
              <AppText variant="caption" color="textSecondary" style={styles.text}>
                {t(blocked === false ? 'secret.notBlocked' : 'secret.blocked')}
              </AppText>
            </View>
            <Button
              title={t(problem ? 'common.retry' : 'secret.openNow')}
              variant="secondary"
              fullWidth
              loading={opening}
              disabled={blocked === null}
              onPress={() => void open()}
            />
            <Button title={t('secret.notNow')} variant="ghost" fullWidth onPress={onClose} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  top: { alignItems: 'center', gap: Spacing.two },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  body: { flexGrow: 1, justifyContent: 'center', paddingVertical: Spacing.three },
  text: { textAlign: 'center' },
});
