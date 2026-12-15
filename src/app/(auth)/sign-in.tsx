import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

// Placeholder: Google sign-in arrives with the auth story.
export default function SignInScreen() {
  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">معًا</ThemedText>
      <ThemedText>سجّل الدخول للمتابعة</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
