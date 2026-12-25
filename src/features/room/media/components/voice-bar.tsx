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
import { motion, Pulse, useFadeIn } from '@/lib/motion';

import { clockText } from '../clock-text';
import { CANCEL_DISTANCE, LOCK_DISTANCE } from '../hold-gesture';
import type { VoiceState } from '../voice-note';
import { RecordingPreview } from './recording-preview';
import { MicrophoneOff } from './recording-view';
import { LiveWave } from './waveforms';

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
  const fade = useFadeIn({ duration: motion.fast });
  return (
    <Animated.View
      style={[
        styles.strip,
        { flexDirection: numberLineRow(I18nManager.isRTL), backgroundColor: theme.pill },
        fade,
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
    </Animated.View>
  );
}

/** Above the mic while it is held: slide up to here to let go. */
export function LockPill({ drag }: { drag: Animated.ValueXY }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const fade = useFadeIn({ duration: motion.fast });
  return (
    <Animated.View
      accessible
      accessibilityLabel={t('media.voice.slideLock')}
      style={[
        styles.pill,
        {
          backgroundColor: theme.coupleSoft,
          opacity: fade.opacity,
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

/** Pause while recording, resume while paused: the widest thing on the bar. */
function WideButton({
  paused,
  disabled,
  onPress,
}: {
  paused: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const label = t(paused ? 'media.voice.resume' : 'media.voice.pause');
  const color = paused ? theme.coupleText : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.wide,
        {
          flexDirection: numberLineRow(I18nManager.isRTL),
          backgroundColor: paused ? theme.coupleSoft : theme.backgroundElement,
        },
        disabled && styles.off,
      ]}
    >
      <Icon name={paused ? 'microphone' : 'pause'} size={22} color={color} />
      <AppText variant="bodyStrong" style={{ color }} accessibilityLiveRegion="polite">
        {label}
      </AppText>
    </Pressable>
  );
}

/** Recording without a finger on it, or waiting to be sent: every step is a button. */
export function LockedBar({
  state,
  onDelete,
  onPause,
  onResume,
  onSend,
}: {
  state: VoiceState;
  onDelete: () => void;
  onPause: () => void;
  onResume: () => void;
  onSend: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { phase, voice, ready } = state;
  const finishing = phase === 'finishing';
  const row = numberLineRow(I18nManager.isRTL);
  return (
    <View style={[styles.locked, { backgroundColor: theme.pill }]}>
      {voice ? (
        <RecordingPreview voice={voice} levels={state.levels} />
      ) : (
        <View style={[styles.live, { flexDirection: row }]}>
          <AppText variant="bodyStrong">{clockText(state.elapsedMs)}</AppText>
          <LiveWave levels={state.levels} />
        </View>
      )}
      <View style={[styles.buttons, { flexDirection: row }]}>
        <RoundButton
          icon="trash-can-outline"
          label={t('media.voice.delete')}
          disabled={finishing}
          onPress={onDelete}
        />
        {/* A closed recording (the time limit) cannot go on. */}
        {phase === 'review' ? (
          <View style={styles.spacer} />
        ) : (
          <WideButton
            paused={voice !== null}
            disabled={finishing || !ready}
            onPress={voice ? onResume : onPause}
          />
        )}
        <RoundButton
          icon="send"
          label={t('media.voice.send')}
          filled
          busy={finishing}
          disabled={!ready && !voice}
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
  },
  locked: { borderRadius: Radius.xl + Spacing.one, padding: Spacing.snug, gap: Spacing.snug },
  live: {
    alignItems: 'center',
    gap: Spacing.snug,
    minHeight: MinTarget,
    paddingHorizontal: Spacing.two,
  },
  center: { textAlign: 'center' },
  buttons: { alignItems: 'center', gap: Spacing.snug },
  spacer: { flex: 1 },
  wide: {
    flex: 1,
    minHeight: MinTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  round: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.4 },
});
