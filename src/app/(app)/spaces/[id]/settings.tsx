import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Banner,
  Button,
  Dialog,
  FormSection,
  Icon,
  IconButton,
  ListRow,
  KeyboardScreen,
  ScreenHeader,
  Skeleton,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { usePeople } from '@/features/checkins/use-people';
import { displayName } from '@/features/checkins/people';
import { deleteSpace, leaveSpace, removeMember } from '@/features/spaces/api';
import {
  canDeleteSpace,
  canRemoveMember,
  leaveWarning,
  memberCountLabel,
} from '@/features/spaces/logic';
import { AppearanceEditor } from '@/features/spaces/components/appearance-editor';
import { useSpaceAppearance } from '@/features/spaces/use-appearance';
import { useSpaceMembers } from '@/features/spaces/use-members';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { forgetSpaceLater } from '@/lib/query/invalidate';

/** F16: members of a space, leave it, and (owner only) remove a member. */
export default function SpaceSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { session } = useSession();
  const myId = session?.user.id;
  const queryClient = useQueryClient();
  const { spaces } = useSpaces();
  const { members, loaded, confirmed, error, reload } = useSpaceMembers(id);
  const names = usePeople(
    members.map((m) => m.userId),
    myId,
    id,
  );
  const {
    appearance,
    photoUrl,
    error: appearanceError,
    reload: reloadAppearance,
  } = useSpaceAppearance(id);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmLeaving, setConfirmLeaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirmDeleting, setConfirmDeleting] = useState(false);

  const space = spaces.find((s) => s.id === id);
  const isOwner = members.some((m) => m.userId === myId && m.role === 'owner');
  const isMember = members.some((m) => m.userId === myId);

  // Removed by the owner while this screen is open: the space is gone for me, go back home.
  useEffect(() => {
    if (confirmed && myId && !isMember) {
      forgetSpaceLater(queryClient, myId, id);
      router.replace('/' as Href);
    }
  }, [confirmed, myId, isMember, router, queryClient, id]);

  async function leave() {
    setBusy(true);
    setActionError(null);
    const result = await leaveSpace(id);
    setBusy(false);
    setConfirmLeaving(false);
    if (result.error !== null) {
      setActionError(`${t('settings.leaveFailed')}: ${result.error}`);
      reload();
      return;
    }
    if (myId) forgetSpaceLater(queryClient, myId, id);
    router.replace('/' as Href);
  }

  async function remove(userId: string) {
    setBusy(true);
    setActionError(null);
    const result = await removeMember(id, userId);
    setBusy(false);
    setRemoving(null);
    if (result.error !== null) setActionError(`${t('settings.removeFailed')}: ${result.error}`);
    reload();
  }

  async function destroy() {
    setBusy(true);
    setActionError(null);
    const result = await deleteSpace(id, appearance?.path ?? null);
    setBusy(false);
    setConfirmDeleting(false);
    if (result.error !== null) {
      setActionError(`${t('deleteSpace.failed')}: ${result.error}`);
      reload();
      reloadAppearance();
      return;
    }
    if (myId) forgetSpaceLater(queryClient, myId, id);
    router.replace('/' as Href);
  }

  const removingName = removing ? displayName(removing, names) : '';
  const loadError = error ?? appearanceError;
  const loading = !loaded && !loadError;

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <ScreenHeader
          title={t('settings.title')}
          subtitle={appearance?.title}
          onBack={() => router.back()}
        />

        {loadError ? (
          <>
            <Banner tone="error" message={loadError} />
            {!loaded || appearanceError ? (
              <Button
                title={t('common.retry')}
                icon="refresh"
                variant="secondary"
                onPress={() => {
                  reload();
                  reloadAppearance();
                }}
              />
            ) : null}
          </>
        ) : null}
        {actionError ? (
          <Banner tone="error" message={actionError} onDismiss={() => setActionError(null)} />
        ) : null}

        {loading ? (
          <View
            style={styles.group}
            accessible
            accessibilityLabel={t('polish.loading')}
            accessibilityLiveRegion="polite"
          >
            <Skeleton height={96} radius={16} />
            <Skeleton height={160} radius={16} />
            <Skeleton height={120} radius={16} />
          </View>
        ) : null}

        {appearance ? (
          <FormSection title={t('forms.settings.appearance')}>
            <AppearanceEditor
              spaceId={id}
              appearance={appearance}
              photoUrl={photoUrl}
              showPreview
              onChanged={reloadAppearance}
            />
          </FormSection>
        ) : null}

        {isMember ? (
          <ListRow
            title={t('notif.spaceRow')}
            subtitle={t('notif.spaceRowHint')}
            height={64}
            leading={<Icon name="bell-outline" color="primary" />}
            trailing={<Icon name="chevron-right" color="textSecondary" />}
            onPress={() => router.push(`/spaces/${id}/notifications` as Href)}
          />
        ) : null}

        {/* A couple has no member list (brief 4.2): the partner opens from the space screen. */}
        {loaded && space?.type !== 'couple' ? (
          <FormSection
            title={
              space
                ? t('settings.membersWithCount', {
                    count: memberCountLabel(members.length, space.maxMembers),
                  })
                : t('settings.members')
            }
          >
            <View style={styles.group}>
              {members.map((member) => {
                const mine = member.userId === myId;
                const name = mine ? t('common.you') : displayName(member.userId, names);
                return (
                  <View key={member.userId} style={styles.member}>
                    <Avatar name={name} size={44} />
                    <View style={styles.memberText}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {name}
                      </AppText>
                    </View>
                    {member.role === 'owner' ? (
                      <View style={[styles.badge, { backgroundColor: theme.accentSoft }]}>
                        <AppText variant="label" color="accent">
                          {t('forms.settings.ownerBadge')}
                        </AppText>
                      </View>
                    ) : null}
                    {canRemoveMember(isOwner, myId, member.userId) ? (
                      <IconButton
                        icon="account-remove-outline"
                        tone="danger"
                        accessibilityLabel={t('forms.settings.removeLabel', { name })}
                        disabled={busy}
                        onPress={() => setRemoving(member.userId)}
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </FormSection>
        ) : null}

        {isMember ? (
          <FormSection
            tone="danger"
            title={t('forms.dangerZone')}
            description={t('forms.settings.leaveHint')}
          >
            <Button
              title={t('settings.leave')}
              icon="logout"
              variant="danger"
              fullWidth
              disabled={busy}
              onPress={() => setConfirmLeaving(true)}
            />
            {canDeleteSpace(isOwner) ? (
              <>
                <AppText variant="caption" color="textSecondary">
                  {t('deleteSpace.hint')}
                </AppText>
                <Button
                  title={t('deleteSpace.button')}
                  icon="delete-outline"
                  variant="danger"
                  fullWidth
                  disabled={busy}
                  onPress={() => setConfirmDeleting(true)}
                />
              </>
            ) : null}
          </FormSection>
        ) : null}
      </KeyboardScreen>

      <Dialog
        visible={confirmLeaving}
        title={t('settings.leave')}
        message={leaveWarning(isOwner, members.length)}
        onDismiss={() => setConfirmLeaving(false)}
        actions={[
          { label: t('common.leave'), variant: 'danger', loading: busy, onPress: leave },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setConfirmLeaving(false) },
        ]}
      />
      <Dialog
        visible={confirmDeleting}
        title={t('deleteSpace.title')}
        message={t('deleteSpace.message')}
        onDismiss={() => setConfirmDeleting(false)}
        actions={[
          { label: t('deleteSpace.confirm'), variant: 'danger', loading: busy, onPress: destroy },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setConfirmDeleting(false) },
        ]}
      />
      <Dialog
        visible={removing !== null}
        title={t('settings.removeTitle')}
        message={t('settings.removeConfirm', { name: removingName })}
        onDismiss={() => setRemoving(null)}
        actions={[
          {
            label: t('common.remove'),
            variant: 'danger',
            loading: busy,
            onPress: () => (removing ? remove(removing) : undefined),
          },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setRemoving(null) },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  group: { gap: Spacing.two },
  member: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 56 },
  memberText: { flex: 1 },
  badge: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
});
