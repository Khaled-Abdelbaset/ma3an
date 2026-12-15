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
import { useSpaceMembers } from '@/features/spaces/use-members';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTheme } from '@/hooks/use-theme';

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
  const [busy, setBusy] = useState(false);

  const space = spaces.find((s) => s.id === id);
  const isOwner = members.some((m) => m.userId === myId && m.role === 'owner');
  const isMember = members.some((m) => m.userId === myId);

  // Removed by the owner while this screen is open: the space is gone for me, go back home.
  useEffect(() => {
    if (loaded && myId && !isMember) router.replace('/' as Href);
  }, [loaded, myId, isMember, router]);

  function confirmLeave() {
    Alert.alert('الخروج من المساحة', leaveWarning(isOwner, members.length), [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'خروج',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const result = await leaveSpace(id);
          setBusy(false);
          if (result.error !== null) {
            Alert.alert('تعذّر الخروج', result.error);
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
    Alert.alert('إزالة عضو', `هل تريد إزالة ${name} من المساحة؟ سيفقد الوصول إليها فورًا.`, [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'إزالة',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const result = await removeMember(id, userId);
          setBusy(false);
          if (result.error !== null) Alert.alert('تعذّرت الإزالة', result.error);
          reload();
        },
      },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'إعدادات المساحة' }} />
      <ScrollView contentContainerStyle={styles.content}>
        {space ? <ThemedText type="subtitle">{space.title}</ThemedText> : null}
        {error ? (
          <ThemedText accessibilityRole="alert" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}
        <ThemedText type="smallBold" themeColor="textSecondary">
          {space ? `الأعضاء — ${memberCountLabel(members.length, space.maxMembers)}` : 'الأعضاء'}
        </ThemedText>
        {members.map((member) => (
          <ThemedView
            key={member.userId}
            style={[styles.row, { backgroundColor: theme.backgroundElement }]}
          >
            <ThemedView style={styles.rowText}>
              <ThemedText>
                {member.userId === myId ? 'أنت' : displayName(member.userId, names)}
              </ThemedText>
              {member.role === 'owner' ? (
                <ThemedText type="small" themeColor="textSecondary">
                  صاحب المساحة
                </ThemedText>
              ) : null}
            </ThemedView>
            {canRemoveMember(isOwner, myId, member.userId) ? (
              <ThemedText
                type="linkPrimary"
                accessibilityRole="button"
                onPress={busy ? undefined : () => confirmRemove(member.userId)}
              >
                إزالة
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
            الخروج من المساحة
          </ThemedText>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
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
