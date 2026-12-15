import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { signInWithGoogle, signInWithEmail } from '@/features/auth/api';
import {
  AuthScreen,
  AuthError,
  GoogleButton,
  OrDivider,
  SwitchPrompt,
} from '@/features/auth/components/auth-screen';
import { hasErrors, validateSignIn, type AuthFieldErrors } from '@/features/auth/validation';
import { useTranslation } from '@/i18n';

export default function SignInScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [formError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function submit() {
    const found = validateSignIn({ email, password });
    setErrors(found);
    setAuthError(null);
    if (hasErrors(found)) return;

    setLoading(true);
    const { error } = await signInWithEmail({ email, password });
    setLoading(false);
    // On success the session provider updates and the route guard moves us into the app.
    if (error) setAuthError(error);
  }

  async function google() {
    setAuthError(null);
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    setGoogleLoading(false);
    // On success the session provider updates and the route guard moves us into the app.
    if (error) setAuthError(error);
  }

  return (
    <AuthScreen heading={t('authUi.signIn.heading')} subheading={t('authUi.signIn.sub')}>
      {[
        <GoogleButton key="google" onPress={google} loading={googleLoading} disabled={loading} />,
        <OrDivider key="or" label={t('authUi.or')} />,
        <View key="form" style={styles.form}>
          <TextField
            label={t('auth.field.email')}
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            placeholder={t('authUi.emailPlaceholder')}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <TextField
            ref={passwordRef}
            label={t('auth.field.password')}
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <AuthError message={formError} />
          <Button
            title={t('auth.signIn.submit')}
            onPress={submit}
            variant="secondary"
            size="lg"
            fullWidth
            loading={loading}
            disabled={googleLoading}
          />
        </View>,
        <SwitchPrompt
          key="switch"
          question={t('authUi.noAccount')}
          action={t('auth.signUp.title')}
          onPress={() => router.replace('/sign-up')}
        />,
      ]}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
});
