import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  type TextInputProps,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { LanguageLink } from '@/components/language-switch';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { START_ALIGN } from '@/lib/rtl';

export function AuthLayout({
  title,
  children,
  showLanguage = false,
}: {
  title: string;
  children: ReactNode;
  /** Small language link, for the signed-out screens. */
  showLanguage?: boolean;
}) {
  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {showLanguage ? <LanguageLink /> : null}
          <ThemedText type="title" style={styles.heading}>
            {t('common.appName')}
          </ThemedText>
          <ThemedText type="subtitle" style={styles.heading}>
            {title}
          </ThemedText>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

export function Field({
  label,
  error,
  ...input
}: TextInputProps & { label: string; error?: string }) {
  const theme = useTheme();
  return (
    <ThemedView style={styles.field}>
      <ThemedText type="small">{label}</ThemedText>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          { color: theme.text, backgroundColor: theme.backgroundElement },
          error ? styles.inputError : null,
        ]}
      />
      {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}
    </ThemedView>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading || disabled}
      onPress={onPress}
      style={[styles.button, loading || disabled ? styles.buttonDisabled : null]}
    >
      {loading ? (
        <ActivityIndicator color="#ffffff" />
      ) : (
        <ThemedText style={styles.buttonText}>{title}</ThemedText>
      )}
    </Pressable>
  );
}

/** "Continue with Google" for sign-in and sign-up (one flow does both). */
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
    <Pressable
      accessibilityRole="button"
      disabled={loading || disabled}
      onPress={onPress}
      style={[
        styles.googleButton,
        { borderColor: theme.textSecondary },
        loading || disabled ? styles.buttonDisabled : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={theme.text} />
      ) : (
        <ThemedText style={styles.googleText}>{t('auth.google')}</ThemedText>
      )}
    </Pressable>
  );
}

export function FormError({ message }: { message: string | null }) {
  return message ? <ThemedText style={styles.error}>{message}</ThemedText> : null;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
  heading: { textAlign: 'center' },
  field: { gap: Spacing.one },
  input: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
    // Text starts at the language's start edge (right in Arabic, left in English).
    textAlign: START_ALIGN,
  },
  inputError: { borderWidth: 1, borderColor: '#d93025' },
  error: { color: '#d93025', fontSize: 14 },
  button: {
    backgroundColor: '#3c87f7',
    borderRadius: 12,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    marginTop: Spacing.two,
  },
  buttonDisabled: { opacity: 0.6 },
  googleButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  googleText: { fontWeight: 700 },
  buttonText: { color: '#ffffff', fontWeight: 700 },
});
