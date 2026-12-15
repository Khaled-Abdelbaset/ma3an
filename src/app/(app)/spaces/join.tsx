import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';

import { AuthLayout, Field, FormError, PrimaryButton } from '@/features/auth/components/auth-form';
import { t } from '@/i18n';
import { joinSpace } from '@/features/spaces/api';
import { normalizeInviteCode, validateInviteCode } from '@/features/spaces/logic';

/** F7: enter a code. Wrong code, full space and already a member each get their own message. */
export default function JoinSpaceScreen() {
  const router = useRouter();
  const [code, setCode] = useState('');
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

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('space.join.title') }} />
      <AuthLayout title={t('space.join.heading')}>
        <Field
          label={t('space.join.code')}
          value={code}
          onChangeText={(text) => setCode(text.toUpperCase())}
          error={codeError}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
        />
        <FormError message={formError} />
        <PrimaryButton title={t('space.join.submit')} onPress={submit} loading={loading} />
      </AuthLayout>
    </>
  );
}
