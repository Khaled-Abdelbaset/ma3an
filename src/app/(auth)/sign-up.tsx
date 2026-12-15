import { Link } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { signInWithGoogle, signUpWithEmail } from '@/features/auth/api';
import {
  AuthLayout,
  Field,
  FormError,
  GoogleButton,
  PrimaryButton,
} from '@/features/auth/components/auth-form';
import { t } from '@/i18n';
import { hasErrors, validateSignUp, type AuthFieldErrors } from '@/features/auth/validation';

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function submit() {
    const found = validateSignUp({ name, email, password });
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;

    setLoading(true);
    const { error } = await signUpWithEmail({ name, email, password });
    setLoading(false);
    // Email confirmation is off, so a session starts at once and the route guard takes over.
    if (error) setFormError(error);
  }

  async function google() {
    setFormError(null);
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    setGoogleLoading(false);
    // On success the session provider updates and the route guard moves us into the app.
    if (error) setFormError(error);
  }

  return (
    <AuthLayout title={t('auth.signUp.title')} showLanguage>
      <Field
        label={t('auth.field.name')}
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
      />
      <Field
        label={t('auth.field.email')}
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label={t('auth.field.password')}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
      />
      <FormError message={formError} />
      <PrimaryButton
        title={t('auth.signUp.title')}
        onPress={submit}
        loading={loading}
        disabled={googleLoading}
      />
      <GoogleButton onPress={google} loading={googleLoading} disabled={loading} />
      <Link href="/sign-in" style={{ textAlign: 'center' }}>
        <ThemedText type="linkPrimary">{t('auth.signUp.hasAccount')}</ThemedText>
      </Link>
    </AuthLayout>
  );
}
