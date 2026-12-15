import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatNumber } from '@/lib/format';

// Placeholder for "My spaces". The count shows the Arabic-Indic number formatting.
export default function SpacesScreen() {
  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">معًا</ThemedText>
      <ThemedText>مساحاتي ({formatNumber(0)})</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
