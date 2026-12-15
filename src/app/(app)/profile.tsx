import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { Field, FormError, PrimaryButton } from '@/features/auth/components/auth-form';
import { useSession } from '@/features/auth/session-provider';
import { loadContacts, loadMyProfile, updateMyName } from '@/features/profile/api';
import { NicknameRow } from '@/features/profile/components/nickname-row';
import { LanguageSwitch } from '@/components/language-switch';
import { t } from '@/i18n';
import { START_ALIGN } from '@/lib/rtl';
import { PROFILE_NAME_MAX, validateProfileName, type Contact } from '@/features/profile/logic';

/** F21: my name and email, and private nicknames for everyone I share a space with. */
export default function ProfileScreen() {
  const { session } = useSession();
  const myId = session?.user.id;
  const email = session?.user.email;

  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!myId) return;
    const [profile, people] = await Promise.all([loadMyProfile(myId), loadContacts(myId)]);
    if (profile.error === null) setName(profile.data.name);
    if (people.error === null) setContacts(people.data);
    setLoadError(profile.error ?? people.error);
  }, [myId]);

  useEffect(() => {
    // Deferred one tick so the first load is not a synchronous setState inside the effect.
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  async function saveName() {
    const found = validateProfileName(name);
    setNameError(found);
    setMessage(null);
    setFormError(null);
    if (found || saving || !myId) return;
    setSaving(true);
    const result = await updateMyName(myId, name);
    setSaving(false);
    if (result.error !== null) {
      setFormError(result.error);
      return;
    }
    setName(result.data);
    setMessage(t('profile.nameSaved'));
  }

  function onNicknameSaved(userId: string, nickname: string | null) {
    setContacts((list) => list.map((c) => (c.userId === userId ? { ...c, nickname } : c)));
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: t('profile.title') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <LanguageSwitch />
        <Field
          label={t('profile.yourName')}
          value={name}
          onChangeText={setName}
          error={nameError}
          maxLength={PROFILE_NAME_MAX + 10}
        />
        {email ? (
          <ThemedView style={styles.email}>
            <ThemedText type="small">{t('profile.email')}</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.ltr}>
              {email}
            </ThemedText>
          </ThemedView>
        ) : null}
        <FormError message={formError} />
        {message ? <ThemedText themeColor="textSecondary">{message}</ThemedText> : null}
        <PrimaryButton title={t('profile.saveName')} onPress={saveName} loading={saving} />

        <ThemedText type="subtitle" style={styles.section}>
          {t('profile.nicknames.title')}
        </ThemedText>
        <ThemedText themeColor="textSecondary">{t('profile.nicknames.hint')}</ThemedText>
        <FormError message={loadError} />
        {contacts.length === 0 && !loadError ? (
          <ThemedText themeColor="textSecondary">{t('profile.nicknames.empty')}</ThemedText>
        ) : null}
        {myId
          ? contacts.map((contact) => (
              <NicknameRow
                key={contact.userId}
                contact={contact}
                myId={myId}
                onSaved={onNicknameSaved}
              />
            ))
          : null}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.two },
  email: { gap: Spacing.one },
  ltr: { writingDirection: 'ltr', textAlign: START_ALIGN },
  section: { marginTop: Spacing.four },
});
