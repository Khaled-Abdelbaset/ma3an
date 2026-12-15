import { Link } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { signUpWithEmail } from '@/features/auth/api';
import { AuthLayout, Field, FormError, PrimaryButton } from '@/features/auth/components/auth-form';
import { hasErrors, validateSignUp, type AuthFieldErrors } from '@/features/auth/validation';

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <AuthLayout title="إنشاء حساب">
      <Field
        label="الاسم"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
      />
      <Field
        label="البريد الإلكتروني"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="كلمة المرور"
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
      <PrimaryButton title="إنشاء حساب" onPress={submit} loading={loading} />
      <Link href="/sign-in" style={{ textAlign: 'center' }}>
        <ThemedText type="linkPrimary">لديك حساب؟ سجّل الدخول</ThemedText>
      </Link>
    </AuthLayout>
  );
}
