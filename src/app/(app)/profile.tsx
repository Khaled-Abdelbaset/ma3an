import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Banner,
  Button,
  Dialog,
  FormSection,
  Icon,
  KeyboardScreen,
  Skeleton,
  TextField,
  WarmScreen,
  WarmTitle,
  Entrance,
  OptionRow,
  WarmButton,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { signOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { SoundRows } from '@/features/notifications/components/sound-rows';
import { SetupCard } from '@/features/permissions/components/setup-card';
import { updateMyName } from '@/features/profile/api';
import { removeMyAvatar, setMyAvatar } from '@/features/profile/avatar-api';
import { useMyAvatarUrl, useMyProfile } from '@/features/profile/use-my-profile';
import { isPhotoPickerAvailable, pickAvatarPhoto } from '@/features/spaces/photo-picker';
import { LanguageSwitch } from '@/components/language-switch';
import { MotionSwitch } from '@/components/motion-switch';
import { ThemeSwitch } from '@/components/theme-switch';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { invalidateMyProfile } from '@/lib/query/invalidate';
import { queryKeys } from '@/lib/query/keys';
import { errorText } from '@/lib/query/unwrap';
import { START_ALIGN } from '@/lib/rtl';
import { isTextChanged, PROFILE_NAME_MAX, validateProfileName } from '@/features/profile/logic';

/** F21: my name and email. Private nicknames live in each space's member sheet (MA3-24). */
export default function ProfileScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { session } = useSession();
  const myId = session?.user.id;
  const queryClient = useQueryClient();
  const email = session?.user.email;

  // The profile comes from the shared cache (the same entry Home reads), so the screen opens
  // with the name and photo already there. `draft` is what I am typing; null means untouched.
  const profileQuery = useMyProfile();
  const profile = profileQuery.data;
  const savedName = profile?.name ?? '';
  const avatarValue = profile?.avatarUrl ?? null;
  const avatarUri = useMyAvatarUrl();
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? savedName;
  const loaded = !profileQuery.isPending;
  const loadError = profile ? null : errorText(profileQuery.error);
  const [nameError, setNameError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const canPickPhoto = isPhotoPickerAvailable();
  const [photoMenu, setPhotoMenu] = useState(false);

  function writeProfile(change: Partial<{ name: string; avatarUrl: string | null }>) {
    if (!myId) return;
    queryClient.setQueryData(queryKeys.profile(myId), (old: typeof profile) =>
      old ? { ...old, ...change } : old,
    );
    void invalidateMyProfile(queryClient, myId);
  }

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
    setDraft(null);
    writeProfile({ name: result.data });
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
      writeProfile({ avatarUrl: result.data });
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
    writeProfile({ avatarUrl: null });
    setMessage(t('profile.photo.removed'));
  }

  async function confirmSignOut() {
    setSigningOut(true);
    const { error: failed } = await signOut();
    setSigningOut(false);
    setSignOutOpen(false);
    if (failed) setSignOutError(failed);
  }

  const shownName = savedName || name;
  const photoTappable = canPickPhoto || !!avatarValue;
  const nameChanged = isTextChanged(name, savedName);
  // With a photo, a tap asks what to do with it; without one it goes straight to picking.
  const tapPhoto = () => (avatarValue ? setPhotoMenu(true) : void changePhoto());

  return (
    <WarmScreen>
      <SafeAreaView style={styles.flex}>
        <KeyboardScreen style={styles.clear} contentContainerStyle={styles.content}>
          <WarmTitle title={t('profile.title')} onBack={() => router.back()} />

          <Entrance style={styles.hero}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={avatarValue ? t('profile.photo.change') : t('profile.photo.add')}
              accessibilityState={{ disabled: !photoTappable || photoBusy, busy: photoBusy }}
              disabled={!photoTappable || photoBusy}
              onPress={tapPhoto}
            >
              <Avatar name={shownName || email || t('common.member')} uri={avatarUri} size={88} />
              {photoTappable ? (
                <View style={[styles.badge, { backgroundColor: theme.surfaceSoft }]}>
                  {photoBusy ? (
                    <ActivityIndicator size="small" color={theme.primary} />
                  ) : (
                    <Icon name="camera-outline" size={18} color="primaryText" />
                  )}
                </View>
              ) : null}
            </Pressable>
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
          </Entrance>

          {loadError ? (
            <>
              <Banner tone="error" message={loadError} />
              <Button
                title={t('common.retry')}
                icon="refresh"
                variant="secondary"
                onPress={() => {
                  void profileQuery.refetch();
                }}
              />
            </>
          ) : null}

          <SetupCard />

          <View style={styles.group}>
            <TextField
              label={t('profile.yourName')}
              value={name}
              onChangeText={(text) => {
                setDraft(text);
                setMessage(null);
              }}
              error={nameError}
              maxLength={PROFILE_NAME_MAX + 10}
              onSubmitEditing={saveName}
            />
            {formError ? <Banner tone="error" message={formError} /> : null}
            {message ? <Banner tone="success" message={message} /> : null}
            {nameChanged || saving ? (
              <WarmButton title={t('profile.saveName')} loading={saving} onPress={saveName} />
            ) : null}
          </View>

          <FormSection title={t('forms.profile.appearance')}>
            <ThemeSwitch />
            <MotionSwitch />
          </FormSection>

          <FormSection title={t('forms.profile.language')}>
            <LanguageSwitch />
          </FormSection>

          <OptionRow
            icon="bell-outline"
            title={t('notif.profileRow')}
            detail={t('notif.profileRowHint')}
            accessibilityLabel={t('notif.profileRow')}
            onPress={() => router.push('/notifications' as Href)}
          />

          <SoundRows />

          <OptionRow
            icon="cloud-upload-outline"
            title={t('backup.title')}
            detail={t('backup.profileRowHint')}
            accessibilityLabel={t('backup.title')}
            onPress={() => router.push('/backup' as Href)}
          />

          <OptionRow
            icon="shield-lock-outline"
            title={t('privacy.profileRow')}
            detail={t('privacy.profileRowHint')}
            accessibilityLabel={t('privacy.profileRow')}
            onPress={() => router.push('/privacy' as Href)}
          />

          <OptionRow
            icon="history"
            title={t('updates.title')}
            detail={t('updates.profileRowHint')}
            accessibilityLabel={t('updates.title')}
            onPress={() => router.push('/updates' as Href)}
          />

          <OptionRow
            icon="file-document-outline"
            title={t('licences.profileRow')}
            detail={t('licences.profileRowHint')}
            accessibilityLabel={t('licences.profileRow')}
            onPress={() => router.push('/licences' as Href)}
          />

          {signOutError ? (
            <Banner tone="error" message={`${t('home.signOutFailed')}: ${signOutError}`} />
          ) : null}
          <Button
            title={t('home.signOut')}
            variant="dangerText"
            onPress={() => {
              setSignOutError(null);
              setSignOutOpen(true);
            }}
          />
          <Dialog
            visible={photoMenu}
            title={shownName || t('profile.title')}
            onDismiss={() => setPhotoMenu(false)}
            actions={[
              ...(canPickPhoto
                ? [
                    {
                      label: t('profile.photo.change'),
                      onPress: () => {
                        setPhotoMenu(false);
                        void changePhoto();
                      },
                    },
                  ]
                : []),
              {
                label: t('profile.photo.remove'),
                variant: 'secondary',
                onPress: () => {
                  setPhotoMenu(false);
                  void removePhoto();
                },
              },
              { label: t('common.cancel'), variant: 'ghost', onPress: () => setPhotoMenu(false) },
            ]}
          />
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
                // Signing out removes the chat from this phone (PRIVACY_DESIGN.md §6.6).
                label: t('backup.signOutFirst'),
                variant: 'secondary',
                onPress: () => {
                  setSignOutOpen(false);
                  router.push('/backup' as Href);
                },
              },
              {
                label: t('homeR5.signOutStay'),
                variant: 'secondary',
                onPress: () => setSignOutOpen(false),
              },
            ]}
          />
        </KeyboardScreen>
      </SafeAreaView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clear: { backgroundColor: 'transparent' },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  hero: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two },
  group: { gap: Spacing.two },
  badge: {
    position: 'absolute',
    bottom: 0,
    end: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  ltr: { writingDirection: 'ltr', textAlign: START_ALIGN },
});
