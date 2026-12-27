import { useNavigation } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Icon } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing, elevation } from '@/constants/theme';
import { HeartBurst } from '@/features/room/selection/components/heart-burst';
import { Envelope } from '@/features/secret/components/envelope';
import { flapRoom } from '@/features/secret/components/envelope-art';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { easingFor } from '@/lib/motion/hooks';

import type { CardStatus } from '../status-looks';
import { StatusPill } from './letter-card';

export type Letter = {
  id: string;
  title: string;
  body: string;
  /** When it came or goes, and how often. */
  lines: string[];
  status?: CardStatus;
};

const ENVELOPE = 200;
/** How far the letter stays inside the envelope. */
const TUCKED = 56;
/** The lifted flap stands this much higher, over blank paper. */
const FLAP = flapRoom(ENVELOPE);

/**
 * V6-10: one scheduled message, opened. The envelope arrives, its seal breaks and the letter
 * rises out of it with a few hearts. With reduced motion it is simply there, already open.
 * Give it the message's id as its `key`, so another one opens afresh.
 */
export function LetterPopup({ letter, onClose }: { letter: Letter; onClose: () => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const navigation = useNavigation();
  const { t } = useTranslation();
  const [arrive] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(0));
  const [stage, setStage] = useState<'sealed' | 'open' | 'celebrate'>('sealed');

  // Stable: the hearts would start again with every new one.
  const settle = useCallback(() => setStage('open'), []);

  useEffect(() => {
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    const still = () => {
      arrive.setValue(1);
      rise.setValue(1);
      setStage('open');
    };
    // Asked here, not read from a hook: the hook answers "no" on the first frame.
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (!active) return;
        if (reduced) return still();
        animation = Animated.timing(arrive, {
          toValue: 1,
          duration: 420,
          easing: easingFor('enter'),
          useNativeDriver: true,
        });
        animation.start(({ finished }) => {
          if (!finished || !active) return;
          setStage('celebrate');
          animation = Animated.timing(rise, {
            toValue: 1,
            delay: 160,
            duration: 560,
            easing: easingFor('enter'),
            useNativeDriver: true,
          });
          animation.start();
        });
      });
    return () => {
      active = false;
      animation?.stop();
    };
  }, [arrive, rise]);

  // Another screen came on top (a tapped notification): it must not stay open underneath.
  useEffect(() => navigation.addListener('blur', onClose), [navigation, onClose]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <View accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: arrive }]}>
        <Pressable
          accessible={false}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }]}
        />
      </Animated.View>
      <View
        pointerEvents="box-none"
        style={[
          styles.column,
          { paddingTop: insets.top + Spacing.four, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <Animated.View
          style={[
            styles.paper,
            elevation('high', dark),
            {
              backgroundColor: theme.surface,
              opacity: rise,
              transform: [
                { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) },
                { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
              ],
            },
          ]}
        >
          <Icon name="heart" size={22} color="couple" />
          <AppText variant="heading" color="coupleText" accessibilityRole="header">
            {letter.title}
          </AppText>
          <ScrollView
            style={{ maxHeight: height * 0.36, alignSelf: 'stretch' }}
            contentContainerStyle={styles.words}
          >
            <AppText variant="title" style={styles.text}>
              {letter.body}
            </AppText>
          </ScrollView>
          {letter.status ? <StatusPill status={letter.status} /> : null}
          {letter.lines.map((line) => (
            <AppText key={line} variant="caption" color="textSecondary" style={styles.text}>
              {line}
            </AppText>
          ))}
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.envelope,
            {
              opacity: arrive,
              transform: [
                { translateY: arrive.interpolate({ inputRange: [0, 1], outputRange: [-80, 0] }) },
                { scale: arrive.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
              ],
            },
          ]}
        >
          <Envelope width={ENVELOPE} open={stage !== 'sealed'} roomAbove />
          {stage === 'celebrate' ? <HeartBurst onDone={settle} /> : null}
        </Animated.View>
        <Button title={t('common.close')} variant="secondary" onPress={onClose} />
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
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  paper: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    paddingBottom: Spacing.four + TUCKED + FLAP,
    borderRadius: Radius.xl,
  },
  // Above the paper, also above its Android shadow.
  envelope: { marginTop: -(TUCKED + FLAP), marginBottom: Spacing.four, zIndex: 1, elevation: 12 },
  words: { paddingVertical: Spacing.two },
  text: { textAlign: 'center' },
});
