import {
  ActivityIndicator,
  Animated,
  I18nManager,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { AppText, Banner, Icon, type IconName } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { numberLineRow } from '@/lib/direction';
import { Pulse } from '@/lib/motion';

import { clockText } from '../clock-text';
import { CANCEL_DISTANCE, LOCK_DISTANCE } from '../hold-gesture';
import { LIVE_BARS, type VoiceState } from '../voice-note';
import { MicrophoneOff } from './recording-view';
import { VoicePlayer } from './voice-player';

/** The beating dot and the time so far. */
function Timer({ elapsedMs, beating }: { elapsedMs: number; beating: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.timer, { flexDirection: numberLineRow(I18nManager.isRTL) }]}>
      <Pulse active={beating} scale={1.35} period={1000}>
        <View
          style={[styles.dot, { backgroundColor: beating ? theme.couple : theme.textSecondary }]}
        />
      </Pulse>
      <AppText variant="bodyStrong">{clockText(elapsedMs)}</AppText>
    </View>
  );
}

/** Over the message box while the finger is down: the time, and the way to throw it away. */
export function HoldingStrip({ elapsedMs, drag }: { elapsedMs: number; drag: Animated.ValueXY }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const range = [-CANCEL_DISTANCE, 0];
  return (
    <View
      style={[
        styles.strip,
        { flexDirection: numberLineRow(I18nManager.isRTL), backgroundColor: theme.pill },
      ]}
    >
      <Timer elapsedMs={elapsedMs} beating />
      <Animated.View
        style={[
          styles.slide,
          {
            flexDirection: numberLineRow(I18nManager.isRTL),
            opacity: drag.x.interpolate({
              inputRange: range,
              outputRange: [0.2, 1],
              extrapolate: 'clamp',
            }),
            transform: [
              {
                translateX: drag.x.interpolate({
                  inputRange: range,
                  outputRange: [-Spacing.four, 0],
                  extrapolate: 'clamp',
                }),
              },
            ],
          },
        ]}
      >
        <Icon name="chevron-double-left" size={20} color="textSecondary" />
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {t('media.voice.slideCancel')}
        </AppText>
      </Animated.View>
    </View>
  );
}

/** Above the mic while it is held: slide up to here to let go. */
export function LockPill({ drag }: { drag: Animated.ValueXY }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Animated.View
      accessible
      accessibilityLabel={t('media.voice.slideLock')}
      style={[
        styles.pill,
        {
          backgroundColor: theme.coupleSoft,
          borderColor: theme.couple,
          transform: [
            {
              translateY: drag.y.interpolate({
                inputRange: [-LOCK_DISTANCE, 0],
                outputRange: [-Spacing.three, 0],
                extrapolate: 'clamp',
              }),
            },
          ],
        },
      ]}
    >
      <Icon name="lock-outline" size={22} color={theme.coupleText} />
      <Icon name="chevron-up" size={20} color={theme.coupleText} />
    </Animated.View>
  );
}

function LiveBars({ levels, still }: { levels: number[]; still: boolean }) {
  const theme = useTheme();
  const quiet = Array.from({ length: Math.max(0, LIVE_BARS - levels.length) }, () => 0);
  return (
    <View
      style={[styles.bars, { flexDirection: numberLineRow(I18nManager.isRTL) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[...quiet, ...levels].map((level, index) => (
        <View
          key={index}
          style={[
            styles.bar,
            {
              height: 4 + (level / 100) * 24,
              backgroundColor: still ? theme.textSecondary : theme.couple,
            },
          ]}
        />
      ))}
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  filled = false,
  busy = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  filled?: boolean;
  busy?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[
        styles.round,
        { backgroundColor: filled ? theme.couple : theme.coupleSoft },
        disabled && styles.off,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={filled ? theme.onPrimary : theme.coupleText} />
      ) : (
        <Icon name={icon} size={22} color={filled ? theme.onPrimary : theme.coupleText} />
      )}
    </Pressable>
  );
}

/** Recording without a finger on it, or waiting to be sent: every step is a button. */
export function LockedBar({
  state,
  onDelete,
  onPause,
  onResume,
  onListen,
  onSend,
}: {
  state: VoiceState;
  onDelete: () => void;
  onPause: () => void;
  onResume: () => void;
  onListen: () => void;
  onSend: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { phase, voice, ready } = state;
  const finishing = phase === 'finishing';
  const paused = phase === 'paused';
  const row = numberLineRow(I18nManager.isRTL);
  return (
    <View style={[styles.locked, { backgroundColor: theme.pill, borderColor: theme.border }]}>
      {voice ? (
        <View style={styles.player}>
          <VoicePlayer uri={voice.uri} durationMs={voice.durationMs} waveform={voice.waveform} />
        </View>
      ) : (
        <View style={[styles.live, { flexDirection: row }]}>
          <Timer elapsedMs={state.elapsedMs} beating={phase === 'locked' && ready} />
          <LiveBars levels={state.levels} still={paused} />
        </View>
      )}
      {voice ? null : (
        <AppText
          variant="caption"
          color="textSecondary"
          style={styles.center}
          accessibilityLiveRegion="polite"
        >
          {t(paused ? 'media.voice.paused' : 'media.voice.recording')}
        </AppText>
      )}
      <View style={[styles.buttons, { flexDirection: row }]}>
        <RoundButton
          icon="trash-can-outline"
          label={t('media.voice.delete')}
          disabled={finishing}
          onPress={onDelete}
        />
        {voice ? null : (
          <RoundButton
            icon={paused ? 'microphone' : 'pause'}
            label={t(paused ? 'media.voice.resume' : 'media.voice.pause')}
            disabled={finishing || !ready}
            onPress={paused ? onResume : onPause}
          />
        )}
        {paused ? (
          <RoundButton icon="ear-hearing" label={t('media.voice.listen')} onPress={onListen} />
        ) : null}
        <RoundButton
          icon="send"
          label={t('media.voice.send')}
          filled
          busy={finishing}
          disabled={!ready}
          onPress={onSend}
        />
      </View>
    </View>
  );
}

/** What went wrong, or a gentle word about how it works. */
export function VoiceNotice({ state }: { state: VoiceState }) {
  const { t } = useTranslation();
  const { hint, problem } = state;
  if (problem === 'denied') return <MicrophoneOff />;
  if (problem) {
    return (
      <Banner
        tone="error"
        message={t(problem === 'tooLarge' ? 'media.err.tooLarge' : 'media.err.record')}
      />
    );
  }
  if (!hint) return null;
  return (
    <AppText
      variant="caption"
      color="textSecondary"
      style={styles.center}
      accessibilityLiveRegion="polite"
    >
      {t(`media.voice.hint.${hint}`)}
    </AppText>
  );
}

const styles = StyleSheet.create({
  timer: { alignItems: 'center', gap: Spacing.two },
  dot: { width: 10, height: 10, borderRadius: 5 },
  strip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
    borderRadius: Radius.xl,
  },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.one },
  pill: {
    position: 'absolute',
    bottom: MinTarget + Spacing.three,
    width: MinTarget,
    paddingVertical: Spacing.snug,
    gap: Spacing.one,
    alignItems: 'center',
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  locked: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.snug, gap: Spacing.two },
  live: { alignItems: 'center', gap: Spacing.snug },
  player: { alignItems: 'center' },
  bars: {
    flex: 1,
    height: 28,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    overflow: 'hidden',
  },
  bar: { width: 3, borderRadius: 2 },
  center: { textAlign: 'center' },
  buttons: { alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.4 },
});
