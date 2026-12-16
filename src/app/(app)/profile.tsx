import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Banner,
  Button,
  Dialog,
  EmptyState,
  FormSection,
  Icon,
  ListRow,
  ScreenHeader,
  Skeleton,
  TextField,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { signOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { loadContacts, loadMyProfile, updateMyName } from '@/features/profile/api';
import { removeMyAvatar, resolveAvatarUrl, setMyAvatar } from '@/features/profile/avatar-api';
import { isPhotoPickerAvailable, pickAvatarPhoto } from '@/features/spaces/photo-picker';
import { NicknameRow } from '@/features/profile/components/nickname-row';
import { LanguageSwitch } from '@/components/language-switch';
import { MotionSwitch } from '@/components/motion-switch';
import { ThemeSwitch } from '@/components/theme-switch';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { START_ALIGN } from '@/lib/rtl';
import {
  isTextChanged,
  PROFILE_NAME_MAX,
  validateProfileName,
  type Contact,
} from '@/features/profile/logic';

/** F21: my name and email, and private nicknames for everyone I share a space with. */
export default function ProfileScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { session } = useSession();
  const myId = session?.user.id;
  const email = session?.user.email;

  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [avatarValue, setAvatarValue] = useState<string | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const canPickPhoto = isPhotoPickerAvailable();

  const load = useCallback(async () => {
    if (!myId) return;
    const [profile, people] = await Promise.all([loadMyProfile(myId), loadContacts(myId)]);
    if (profile.error === null) {
      setName(profile.data.name);
      setSavedName(profile.data.name);
      setAvatarValue(profile.data.avatarUrl);
      setAvatarUri(await resolveAvatarUrl(profile.data.avatarUrl));
    }
    if (people.error === null) setContacts(people.data);
    setLoadError(profile.error ?? people.error);
    setLoaded(true);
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
    setSavedName(result.data);
    setMessage(t('profile.nameSaved'));
  }

  async function changePhoto() {
    if (!myId || photoBusy) return;
    setMessage(null);
    setFormError(null);
    setPhotoBusy(true);
    try {
      const bytes = await pickAvatarPhoto();
      if (!bytes) return;
      const result = await setMyAvatar(myId, bytes, avatarValue);
      if (result.error !== null) {
        setFormError(result.error);
        return;
      }
      setAvatarValue(result.data);
      setAvatarUri(await resolveAvatarUrl(result.data));
      setMessage(t('profile.photo.saved'));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    if (!myId || photoBusy) return;
    setMessage(null);
    setFormError(null);
    setPhotoBusy(true);
    const result = await removeMyAvatar(myId, avatarValue);
    setPhotoBusy(false);
    if (result.error !== null) {
      setFormError(result.error);
      return;
    }
    setAvatarValue(null);
    setAvatarUri(null);
    setMessage(t('profile.photo.removed'));
  }

  function onNicknameSaved(userId: string, nickname: string | null) {
    setContacts((list) => list.map((c) => (c.userId === userId ? { ...c, nickname } : c)));
  }

  async function confirmSignOut() {
    setSigningOut(true);
    const { error: failed } = await signOut();
    setSigningOut(false);
    setSignOutOpen(false);
    if (failed) setSignOutError(failed);
  }

  const shownName = savedName || name;

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader title={t('profile.title')} onBack={() => router.back()} />

          <View style={styles.hero}>
            <Avatar name={shownName || email || t('common.member')} uri={avatarUri} size={88} />
            {shownName ? (
              <AppText variant="title" style={styles.center}>
                {shownName}
              </AppText>
            ) : !loaded ? (
              <Skeleton width={160} height={28} />
            ) : null}
            {email ? (
              <AppText color="textSecondary" style={styles.ltr}>
                {email}
              </AppText>
            ) : null}
            <View style={styles.photoActions}>
              {canPickPhoto ? (
                <Button
                  title={avatarValue ? t('profile.photo.change') : t('profile.photo.add')}
                  icon="camera-outline"
                  variant="secondary"
                  loading={photoBusy}
                  onPress={changePhoto}
                />
              ) : null}
              {avatarValue ? (
                <Button
                  title={t('profile.photo.remove')}
                  icon="delete-outline"
                  variant="ghost"
                  disabled={photoBusy}
                  onPress={removePhoto}
                />
              ) : null}
            </View>
          </View>

          {loadError ? (
            <>
              <Banner tone="error" message={loadError} />
              <Button
                title={t('common.retry')}
                icon="refresh"
                variant="secondary"
                onPress={() => {
                  setLoadError(null);
                  load();
                }}
              />
            </>
          ) : null}

          <FormSection title={t('forms.profile.account')}>
            <TextField
              label={t('profile.yourName')}
              value={name}
              onChangeText={(text) => {
                setName(text);
                setMessage(null);
              }}
              error={nameError}
              maxLength={PROFILE_NAME_MAX + 10}
              onSubmitEditing={saveName}
            />
            {formError ? <Banner tone="error" message={formError} /> : null}
            {message ? <Banner tone="success" message={message} /> : null}
            <Button
              title={t('profile.saveName')}
              icon="check"
              loading={saving}
              disabled={!isTextChanged(name, savedName)}
              onPress={saveName}
            />
          </FormSection>

          <FormSection title={t('forms.profile.appearance')}>
            <ThemeSwitch />
            <MotionSwitch />
          </FormSection>

          <FormSection title={t('forms.profile.language')}>
            <LanguageSwitch />
          </FormSection>

          <ListRow
            title={t('notif.profileRow')}
            subtitle={t('notif.profileRowHint')}
            height={64}
            leading={<Icon name="bell-outline" color="primary" />}
            trailing={<Icon name="chevron-right" color="textSecondary" />}
            onPress={() => router.push('/notifications' as Href)}
          />

          <ListRow
            title={t('privacy.profileRow')}
            subtitle={t('privacy.profileRowHint')}
            height={64}
            leading={<Icon name="shield-lock-outline" color="primary" />}
            trailing={<Icon name="chevron-right" color="textSecondary" />}
            onPress={() => router.push('/privacy' as Href)}
          />

          <FormSection
            title={t('profile.nicknames.title')}
            description={t('profile.nicknames.hint')}
          >
            {!loaded && !loadError ? (
              <View style={styles.group}>
                <Skeleton height={56} radius={12} />
                <Skeleton height={56} radius={12} />
              </View>
            ) : null}
            {loaded && contacts.length === 0 && !loadError ? (
              <EmptyState icon="account-multiple-outline" title={t('profile.nicknames.empty')} />
            ) : null}
            {contacts.length > 0 ? (
              <AppText variant="label" color="textSecondary">
                {t('forms.profile.nicknamesCount', { count: contacts.length })}
              </AppText>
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
          </FormSection>

          {signOutError ? (
            <Banner tone="error" message={`${t('home.signOutFailed')}: ${signOutError}`} />
          ) : null}
          <Button
            title={t('home.signOut')}
            icon="logout"
            variant="danger"
            onPress={() => {
              setSignOutError(null);
              setSignOutOpen(true);
            }}
          />
        </ScrollView>

        <Dialog
          visible={signOutOpen}
          title={t('homeR5.signOutTitle')}
          message={t('homeR5.signOutMessage')}
          onDismiss={() => setSignOutOpen(false)}
          actions={[
            {
              label: t('home.signOut'),
              variant: 'danger',
              loading: signingOut,
              onPress: confirmSignOut,
            },
            {
              label: t('homeR5.signOutStay'),
              variant: 'secondary',
              onPress: () => setSignOutOpen(false),
            },
          ]}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  hero: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two },
  group: { gap: Spacing.two },
  photoActions: {
    flexDirection: 'row',
    gap: Spacing.two,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  ltr: { writingDirection: 'ltr', textAlign: START_ALIGN },
});
