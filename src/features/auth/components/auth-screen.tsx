import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { LanguageLink } from '@/components/language-switch';
import { AppText, Banner, Button, Icon } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { entranceTiming } from '../entrance';
import { BrandHeader } from './brand-mark';

/** Fades and lifts its content in, `index` blocks after the first. Native driver only. */
export function Entrance({
  index,
  reduceMotion,
  children,
}: {
  index: number;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const [progress] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    const { delay, duration } = entranceTiming(index, reduceMotion);
    if (duration === 0) {
      progress.setValue(1);
      return;
    }
    const run = Animated.timing(progress, {
      toValue: 1,
      delay,
      duration,
      useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [index, reduceMotion, progress]);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Shared frame: language link, brand header, then the blocks in `children` entering one after
 * another. Keyboard-safe: the scroll view resizes with the keyboard and taps still reach buttons.
 */
export function AuthScreen({
  heading,
  subheading,
  compact = false,
  children,
}: {
  heading: string;
  subheading: string;
  compact?: boolean;
  children: ReactNode[];
}) {
  const theme = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduceMotion(v));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>
          <View style={styles.languageRow}>
            <LanguageLink />
          </View>
          <Entrance index={0} reduceMotion={reduceMotion}>
            <BrandHeader compact={compact} />
          </Entrance>
          <Entrance index={1} reduceMotion={reduceMotion}>
            <View style={styles.headingBlock}>
              <AppText variant="title">{heading}</AppText>
              <AppText variant="body" color="textSecondary">
                {subheading}
              </AppText>
            </View>
          </Entrance>
          {children.map((child, i) => (
            <Entrance key={i} index={i + 2} reduceMotion={reduceMotion}>
              {child}
            </Entrance>
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Neutral "Continue with Google" button: surface fill, hairline border, coloured G. */
export function GoogleButton({
  onPress,
  loading,
  disabled,
}: {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Button
      title={t('auth.google')}
      onPress={onPress}
      variant="outline"
      size="lg"
      fullWidth
      loading={loading}
      disabled={disabled}
      leading={<Icon name="google" size={22} color="#4285F4" />}
      style={{ backgroundColor: theme.surface, borderColor: theme.border }}
    />
  );
}

/** Hairline - label - hairline, between the Google path and the email form. */
export function OrDivider({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.divider}>
      <View style={[styles.line, { backgroundColor: theme.border }]} />
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <View style={[styles.line, { backgroundColor: theme.border }]} />
    </View>
  );
}

export function AuthError({ message }: { message: string | null }) {
  return message ? <Banner tone="error" message={message} /> : null;
}

/** "Question? Action" line at the bottom of the screen. */
export function SwitchPrompt({
  question,
  action,
  onPress,
}: {
  question: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.prompt}>
      <AppText variant="body" color="textSecondary">
        {question}
      </AppText>
      <Button title={action} onPress={onPress} variant="ghost" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: Spacing.four },
  column: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 480),
    alignSelf: 'center',
    gap: Spacing.four,
  },
  languageRow: { alignItems: 'flex-end' },
  headingBlock: { gap: Spacing.one },
  divider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  line: { flex: 1, height: StyleSheet.hairlineWidth, borderRadius: Radius.pill },
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
});
