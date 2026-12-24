import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

import { Icon, type IconName } from './icon';
import { KeyboardScreen } from './keyboard-screen';
import { ScreenHeader } from './screen-header';
import { AppText } from './text';

export type GuidedStepProps = {
  /** The small title beside the back arrow: what is being changed. */
  title: string;
  icon: IconName;
  /** The one thing this screen asks. */
  heading: string;
  hint?: string;
  /** The back arrow and the phone's back button. */
  onBack: () => void;
  children: ReactNode;
};

/** One warm question over the whole screen, for editing something a step at a time. */
export function GuidedStep({ title, icon, heading, hint, onBack, children }: GuidedStepProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  return (
    <Modal
      visible
      animationType={reduced ? 'fade' : 'slide'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onBack}
    >
      <KeyboardScreen
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <ScreenHeader title={title} onBack={onBack} />
        <View style={styles.hero}>
          <Icon name={icon} size={48} color="coupleText" />
          <AppText variant="heading" accessibilityRole="header" style={styles.center}>
            {heading}
          </AppText>
          {hint ? (
            <AppText color="textSecondary" style={styles.center}>
              {hint}
            </AppText>
          ) : null}
        </View>
        {children}
      </KeyboardScreen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  hero: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  center: { textAlign: 'center' },
});
