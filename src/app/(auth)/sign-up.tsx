import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { signInWithGoogle, signUpWithEmail } from '@/features/auth/api';
import {
  AuthScreen,
  AuthError,
  GoogleButton,
  OrDivider,
  SwitchPrompt,
} from '@/features/auth/components/auth-screen';
import {
  MIN_PASSWORD_LENGTH,
  hasErrors,
  validateSignUp,
  type AuthFieldErrors,
} from '@/features/auth/validation';
import { useTranslation } from '@/i18n';

export default function SignUpScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [formError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function submit() {
    const found = validateSignUp({ name, email, password });
    setErrors(found);
    setAuthError(null);
    if (hasErrors(found)) return;

    setLoading(true);
    const { error } = await signUpWithEmail({ name, email, password });
    setLoading(false);
    // Email confirmation is off, so a session starts at once and the route guard takes over.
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
    <AuthScreen compact heading={t('authUi.signUp.heading')} subheading={t('authUi.signUp.sub')}>
      {[
        <GoogleButton key="google" onPress={google} loading={googleLoading} disabled={loading} />,
        <OrDivider key="or" label={t('authUi.or')} />,
        <View key="form" style={styles.form}>
          <TextField
            label={t('auth.field.name')}
            value={name}
            onChangeText={setName}
            error={errors.name}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
          <TextField
            ref={emailRef}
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
            helper={t('authUi.passwordHint', { min: MIN_PASSWORD_LENGTH })}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <AuthError message={formError} />
          <Button
            title={t('auth.signUp.title')}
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
          question={t('authUi.hasAccount')}
          action={t('auth.signIn.title')}
          onPress={() => router.replace('/sign-in')}
        />,
      ]}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
});
