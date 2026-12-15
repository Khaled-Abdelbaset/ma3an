import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { usePeople } from '@/features/checkins/use-people';
import { displayName } from '@/features/checkins/people';
import { leaveSpace, removeMember } from '@/features/spaces/api';
import { canRemoveMember, leaveWarning, memberCountLabel } from '@/features/spaces/logic';
import { AppearanceEditor } from '@/features/spaces/components/appearance-editor';
import { useSpaceAppearance } from '@/features/spaces/use-appearance';
import { useSpaceMembers } from '@/features/spaces/use-members';
import { useSpaces } from '@/features/spaces/use-spaces';
import { SpaceBackground } from '@/features/spaces/components/space-background';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** F16: members of a space, leave it, and (owner only) remove a member. */
export default function SpaceSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { session } = useSession();
  const myId = session?.user.id;
  const { spaces } = useSpaces();
  const { members, loaded, error, reload } = useSpaceMembers(id);
  const names = usePeople(
    members.map((m) => m.userId),
    myId,
  );
  const { appearance, background, photoUrl, reload: reloadAppearance } = useSpaceAppearance(id);
  const [busy, setBusy] = useState(false);

  const space = spaces.find((s) => s.id === id);
  const isOwner = members.some((m) => m.userId === myId && m.role === 'owner');
  const isMember = members.some((m) => m.userId === myId);

  // Removed by the owner while this screen is open: the space is gone for me, go back home.
  useEffect(() => {
    if (loaded && myId && !isMember) router.replace('/' as Href);
  }, [loaded, myId, isMember, router]);

  function confirmLeave() {
    Alert.alert(t('settings.leave'), leaveWarning(isOwner, members.length), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.leave'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const result = await leaveSpace(id);
          setBusy(false);
          if (result.error !== null) {
            Alert.alert(t('settings.leaveFailed'), result.error);
            reload();
            return;
          }
          // The spaces list reloads itself from the realtime event; just go back to it.
          router.replace('/' as Href);
        },
      },
    ]);
  }

  function confirmRemove(userId: string) {
    const name = displayName(userId, names);
    Alert.alert(t('settings.removeTitle'), t('settings.removeConfirm', { name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const result = await removeMember(id, userId);
          setBusy(false);
          if (result.error !== null) Alert.alert(t('settings.removeFailed'), result.error);
          reload();
        },
      },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: t('settings.title') }} />
      <ScrollView contentContainerStyle={styles.content}>
        {appearance ? (
          <SpaceBackground background={background} photoUrl={photoUrl} style={styles.preview}>
            <ThemedText
              type="subtitle"
              style={{ color: background.kind === 'none' ? undefined : background.text }}
            >
              {appearance.title}
            </ThemedText>
          </SpaceBackground>
        ) : null}
        {appearance ? (
          <AppearanceEditor spaceId={id} appearance={appearance} onChanged={reloadAppearance} />
        ) : null}
        {error ? (
          <ThemedText accessibilityRole="alert" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}
        <ThemedText type="smallBold" themeColor="textSecondary">
          {space
            ? t('settings.membersWithCount', {
                count: memberCountLabel(members.length, space.maxMembers),
              })
            : t('settings.members')}
        </ThemedText>
        {members.map((member) => (
          <ThemedView
            key={member.userId}
            style={[styles.row, { backgroundColor: theme.backgroundElement }]}
          >
            <ThemedView style={styles.rowText}>
              <ThemedText>
                {member.userId === myId ? t('common.you') : displayName(member.userId, names)}
              </ThemedText>
              {member.role === 'owner' ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('settings.owner')}
                </ThemedText>
              ) : null}
            </ThemedView>
            {canRemoveMember(isOwner, myId, member.userId) ? (
              <ThemedText
                type="linkPrimary"
                accessibilityRole="button"
                onPress={busy ? undefined : () => confirmRemove(member.userId)}
              >
                {t('common.remove')}
              </ThemedText>
            ) : null}
          </ThemedView>
        ))}
        {isMember ? (
          <ThemedText
            accessibilityRole="button"
            onPress={busy ? undefined : confirmLeave}
            style={styles.leave}
          >
            {t('settings.leave')}
          </ThemedText>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  preview: {
    flex: 0,
    minHeight: 96,
    borderRadius: 16,
    overflow: 'hidden',
    padding: Spacing.three,
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  content: { padding: Spacing.three, gap: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: Spacing.three,
  },
  rowText: { backgroundColor: 'transparent', gap: Spacing.half },
  leave: { color: '#C0392B', marginTop: Spacing.four, textAlign: 'center' },
  error: { color: '#C0392B' },
});
