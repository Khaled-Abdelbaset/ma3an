/**
 * MA3-322: the year-end report. One scene at a time, moved on by hand, or by itself with a
 * story-style bar. The bar's animation is the clock, so pausing keeps the time left.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Animated,
  AppState,
  Easing,
  I18nManager,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, WarmButton, WarmScreen, useWarm } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { buildSteps, scrollShare, stepDuration, underSong } from '../steps';
import type { YearReport } from '../types';
import { Scene } from './scene';
import { Soundtrack } from './soundtrack';

type Props = {
  report: YearReport;
  renderVideo?: (uri: string | number) => ReactNode;
  /** Opens the camera screen for the last photo; left out when it is taken or too late. */
  onLastPhoto?: () => void;
};

export function ReportScreen({ report, renderVideo, onLastPhoto }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const warm = useWarm();
  const steps = useMemo(() => buildSteps(report), [report]);
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  // Once it has played by itself, the bar keeps showing how far the scene got, even paused.
  const [timed, setTimed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [active, setActive] = useState(true);
  const [clock] = useState(() => new Animated.Value(0));
  /** The page, for words longer than the screen: it moves down as they are read. */
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const heights = useRef({ page: 0, words: 0 });
  const step = steps[Math.min(index, steps.length - 1)]!;
  const song = underSong(report);
  const last = index >= steps.length - 1;
  const duration = stepDuration(step, report);

  const go = (next: number) => {
    clock.setValue(0);
    setIndex(Math.max(0, Math.min(next, steps.length - 1)));
  };

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!auto || !active || last) return;
    let stopped = false;
    // The value lives on the native side, so what is left is only known in this callback.
    clock.stopAnimation((from) => {
      if (stopped) return;
      Animated.timing(clock, {
        toValue: 1,
        duration: duration * (1 - from),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished || stopped) return;
        clock.setValue(0);
        setIndex((i) => i + 1);
      });
    });
    return () => {
      stopped = true;
      clock.stopAnimation();
    };
  }, [auto, active, last, index, duration, clock]);

  useEffect(() => {
    if (!auto || !active) return;
    const id = clock.addListener(({ value }) => {
      const hidden = heights.current.words - heights.current.page;
      if (hidden <= 0) return;
      page.current?.scrollTo({ y: hidden * scrollShare(step, report, value), animated: false });
    });
    return () => clock.removeListener(id);
  }, [auto, active, clock, step, report]);

  return (
    <WarmScreen style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      {song ? (
        <Soundtrack
          source={song.source}
          muted={muted || !active}
          ducked={step.kind === 'voice' || step.kind === 'video'}
        />
      ) : null}

      <View
        style={styles.bars}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {steps.map((_, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: warm.card }]}>
            {i <= index ? (
              <Animated.View
                style={[
                  styles.fill,
                  { backgroundColor: warm.accent },
                  i === index &&
                    timed && {
                      transformOrigin: I18nManager.isRTL ? 'right' : 'left',
                      transform: [{ scaleX: clock }],
                    },
                ]}
              />
            ) : null}
          </View>
        ))}
      </View>

      <View style={styles.top}>
        <IconButton icon="close" accessibilityLabel={t('yearReport.close')} onPress={router.back} />
        <View style={styles.spacer} />
        {song ? (
          <IconButton
            icon={muted ? 'music-off' : 'music'}
            accessibilityLabel={t(muted ? 'yearReport.unmute' : 'yearReport.mute')}
            onPress={() => setMuted((m) => !m)}
          />
        ) : null}
        <IconButton
          icon={auto ? 'pause' : 'play'}
          accessibilityLabel={t(auto ? 'yearReport.pause' : 'yearReport.play')}
          onPress={() => {
            setTimed(true);
            setAuto((a) => !a);
          }}
        />
      </View>

      <ScrollView
        key={index}
        ref={page}
        style={styles.flex}
        contentContainerStyle={styles.scene}
        onLayout={(e) => (heights.current.page = e.nativeEvent.layout.height)}
        onContentSizeChange={(_width, height) => (heights.current.words = height)}
        // A finger on the page takes over: the report waits until it is played again.
        onScrollBeginDrag={() => setAuto(false)}
      >
        <Scene
          step={step}
          report={report}
          auto={auto}
          renderVideo={renderVideo}
          asksLastPhoto={!!onLastPhoto}
        />
      </ScrollView>

      <View style={styles.actions}>
        {index === 0 && !last ? (
          <>
            <WarmButton title={t('yearReport.start')} onPress={() => go(1)} />
            <Button
              title={t('yearReport.autoStart')}
              variant="ghost"
              onPress={() => {
                setTimed(true);
                setAuto(true);
                go(1);
              }}
            />
          </>
        ) : (
          <>
            {last && onLastPhoto ? (
              <WarmButton title={t('yearReport.takeLast')} onPress={onLastPhoto} />
            ) : null}
            <WarmButton
              title={t(last ? 'yearReport.close' : 'yearReport.next')}
              onPress={last ? router.back : () => go(index + 1)}
            />
            {index > 0 ? (
              <Button title={t('yearReport.back')} variant="ghost" onPress={() => go(index - 1)} />
            ) : null}
          </>
        )}
      </View>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bars: {
    flexDirection: 'row',
    gap: 3,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  bar: { flex: 1, height: 3, borderRadius: Radius.pill, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.two },
  spacer: { flex: 1 },
  scene: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
    padding: Spacing.four,
  },
  actions: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.three, gap: Spacing.one },
});
