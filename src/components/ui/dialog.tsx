import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button, type ButtonVariant } from './button';
import { SOFT_RADIUS, useSoft } from './soft';
import { AppText } from './text';

export type DialogAction = {
  label: string;
  /** Spoken instead of the label, where the label is playful. */
  accessibilityLabel?: string;
  onPress: () => void;
  /** `danger` is the red, destructive style. Defaults to `primary`. */
  variant?: ButtonVariant;
  loading?: boolean;
};

export type DialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  /** Extra content between the message and the actions. */
  children?: ReactNode;
  /** Stacked full-width buttons, in the order given. */
  actions: readonly DialogAction[];
  /** Back button or a tap outside. */
  onDismiss: () => void;
};

/** A confirmation sheet in the app's style (the system Alert cannot be themed). */
export function Dialog({ visible, title, message, children, actions, onDismiss }: DialogProps) {
  const theme = useTheme();
  const soft = useSoft();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <KeyboardAvoidingView
        style={[styles.overlay, { backgroundColor: theme.overlay }]}
        behavior="padding"
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          accessibilityLabel={title}
          accessible={false}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.box,
            { backgroundColor: theme.surface, borderColor: theme.border },
            soft && { borderWidth: 0, borderRadius: SOFT_RADIUS + Spacing.one },
          ]}
        >
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <AppText variant="heading" accessibilityRole="header">
              {title}
            </AppText>
            {message ? <AppText color="textSecondary">{message}</AppText> : null}
            {children}
            <View style={styles.actions}>
              {actions.map((action) => (
                <Button
                  key={action.label}
                  title={action.label}
                  accessibilityLabel={action.accessibilityLabel}
                  variant={action.variant ?? 'primary'}
                  loading={action.loading}
                  onPress={action.onPress}
                  fullWidth
                />
              ))}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: Spacing.three },
  box: { maxHeight: '85%', borderRadius: Radius.xl, borderWidth: 1 },
  content: { padding: Spacing.three, gap: Spacing.snug },
  actions: { gap: Spacing.two, marginTop: Spacing.one },
});
