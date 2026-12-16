import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Icon, ScreenHeader } from '@/components/ui';
import { FontFamily, Radius, Spacing } from '@/constants/theme';
import { joinSpace } from '@/features/spaces/api';
import { CODE_LENGTH, normalizeInviteCode, validateInviteCode } from '@/features/spaces/logic';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

/** F7: enter a code. Wrong code, full space and already a member each get their own message. */
export default function JoinSpaceScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(false);
  const [codeError, setCodeError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const found = validateInviteCode(code);
    setCodeError(found);
    setFormError(null);
    if (found || loading) return;

    setLoading(true);
    const result = await joinSpace(normalizeInviteCode(code));
    setLoading(false);
    if (result.error !== null) {
      setFormError(result.error);
      return;
    }
    router.back();
  }

  const borderColor = codeError ? theme.error : focused ? theme.primary : theme.border;

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={t('homeR4.joinTitle')}
          subtitle={t('homeR4.joinSubtitle')}
          onBack={() => router.back()}
        />

        <View style={styles.hero}>
          <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
            <Icon name="key-variant" size={30} color="primaryText" />
          </View>
        </View>

        <View style={styles.field}>
          <AppText variant="label" color="textSecondary">
            {t('space.join.code')}
          </AppText>
          <TextInput
            value={code}
            onChangeText={(text) => setCode(text.toUpperCase())}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={submit}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            maxLength={12}
            returnKeyType="go"
            placeholder={t('homeR4.joinPlaceholder')}
            placeholderTextColor={theme.textSecondary}
            maxFontSizeMultiplier={1.3}
            selectionColor={theme.primary}
            accessibilityLabel={t('space.join.code')}
            style={[
              styles.input,
              {
                color: theme.text,
                backgroundColor: theme.surface,
                borderColor,
                borderWidth: focused || codeError ? 2 : 1,
              },
            ]}
          />
          <AppText
            variant="caption"
            color={codeError ? 'error' : 'textSecondary'}
            accessibilityLiveRegion={codeError ? 'polite' : 'none'}
          >
            {codeError ?? t('homeR4.joinHelper', { length: CODE_LENGTH })}
          </AppText>
        </View>

        {formError ? <Banner tone="error" message={formError} /> : null}
        <Button
          title={t('space.join.submit')}
          size="lg"
          fullWidth
          loading={loading}
          onPress={submit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  hero: { alignItems: 'center' },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { gap: Spacing.one },
  // The code is Latin letters and digits: keep it left-to-right, big and widely spaced.
  input: {
    minHeight: 64,
    borderRadius: Radius.lg,
    textAlign: 'center',
    writingDirection: 'ltr',
    letterSpacing: 8,
    fontFamily: FontFamily.bold,
    fontSize: 32,
    paddingHorizontal: Spacing.three,
  },
});
