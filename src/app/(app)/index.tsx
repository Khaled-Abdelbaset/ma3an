import { Stack, useRouter, type Href } from 'expo-router';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { signOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { greetingName } from '@/features/profile/logic';
import { useMyProfileName } from '@/features/profile/use-my-profile';
import { SpaceCard } from '@/features/spaces/components/space-card';
import { useSpaces } from '@/features/spaces/use-spaces';
import { t } from '@/i18n';

/** My spaces (F8): every space with today's progress; tap to open, buttons to create or join. */
export default function SpacesScreen() {
  const router = useRouter();
  const { session } = useSession();
  const profileName = useMyProfileName();
  const name = greetingName(profileName, session?.user.user_metadata?.name as string | undefined);
  const { spaces, loading, error, reload } = useSpaces();

  function confirmSignOut() {
    Alert.alert(t('home.signOut'), t('home.signOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.leave'),
        style: 'destructive',
        onPress: async () => {
          const { error: signOutError } = await signOut();
          if (signOutError) Alert.alert(t('home.signOutFailed'), signOutError);
        },
      },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <ThemedText type="subtitle">{t('home.title', { count: spaces.length })}</ThemedText>
      {name ? (
        <ThemedText themeColor="textSecondary">{t('home.greeting', { name })}</ThemedText>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => router.push('/profile' as Href)}>
        <ThemedText type="linkPrimary">{t('home.profile')}</ThemedText>
      </Pressable>

      <ThemedView style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          style={styles.primary}
          onPress={() => router.push('/spaces/new' as Href)}
        >
          <ThemedText style={styles.primaryText}>{t('home.newSpace')}</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={styles.secondary}
          onPress={() => router.push('/spaces/join' as Href)}
        >
          <ThemedText type="linkPrimary">{t('home.join')}</ThemedText>
        </Pressable>
      </ThemedView>

      {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}

      <FlatList
        data={spaces}
        keyExtractor={(space) => space.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}
        ListEmptyComponent={
          loading ? undefined : (
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {t('home.empty')}
            </ThemedText>
          )
        }
        renderItem={({ item }) => (
          <SpaceCard
            space={item}
            onOpen={() => router.push(`/spaces/${item.id}` as Href)}
            onInvite={() => router.push(`/spaces/${item.id}/invite` as Href)}
          />
        )}
      />

      <Pressable accessibilityRole="button" onPress={confirmSignOut}>
        <ThemedText type="linkPrimary">{t('home.signOut')}</ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.three, paddingTop: Spacing.six, gap: Spacing.two },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  primary: {
    backgroundColor: '#3c87f7',
    borderRadius: 12,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  primaryText: { color: '#ffffff', fontWeight: 700 },
  secondary: { paddingVertical: Spacing.two },
  list: { gap: Spacing.two, paddingVertical: Spacing.two },
  empty: { textAlign: 'center', marginTop: Spacing.five },
  error: { color: '#d93025' },
});
