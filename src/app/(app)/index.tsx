import { Alert, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { signOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { formatNumber } from '@/lib/format';

// Placeholder for "My spaces". Sign-out moves to the Profile screen (F21) later.
export default function SpacesScreen() {
  const { session } = useSession();
  const name = session?.user.user_metadata?.name as string | undefined;

  function confirmSignOut() {
    Alert.alert('تسجيل الخروج', 'هل تريد تسجيل الخروج؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'خروج',
        style: 'destructive',
        onPress: async () => {
          const { error } = await signOut();
          if (error) Alert.alert('تعذّر تسجيل الخروج', error);
        },
      },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">معًا</ThemedText>
      {name ? <ThemedText>أهلًا {name}</ThemedText> : null}
      <ThemedText>مساحاتي ({formatNumber(0)})</ThemedText>
      <Pressable accessibilityRole="button" onPress={confirmSignOut}>
        <ThemedText type="linkPrimary">تسجيل الخروج</ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
