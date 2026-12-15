import { Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { AuthLayout, Field, FormError, PrimaryButton } from '@/features/auth/components/auth-form';
import { createSpace } from '@/features/spaces/api';
import {
  NAME_MAX_LENGTH,
  SPACE_TYPES,
  SPACE_TYPE_INFO,
  isInvitable,
  validateSpaceName,
} from '@/features/spaces/logic';
import type { SpaceType } from '@/features/spaces/types';
import { useTheme } from '@/hooks/use-theme';

/** F5: pick Personal, Couple or Group and a name. Couple and group go on to the invite code. */
export default function NewSpaceScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [name, setName] = useState('');
  const [type, setType] = useState<SpaceType>('personal');
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const found = validateSpaceName(name);
    setNameError(found);
    setFormError(null);
    if (found || loading) return;

    setLoading(true);
    const result = await createSpace(name, type);
    setLoading(false);
    if (result.error !== null) {
      setFormError(result.error);
      return;
    }
    // A personal space is ready at once; the others show their invite code first.
    if (isInvitable(type)) {
      router.replace(`/spaces/${result.data.id}/invite` as Href);
    } else {
      router.back();
    }
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'مساحة جديدة' }} />
      <AuthLayout title="مساحة جديدة">
        <Field
          label="اسم المساحة"
          value={name}
          onChangeText={setName}
          error={nameError}
          maxLength={NAME_MAX_LENGTH}
        />
        <ThemedText type="small">النوع</ThemedText>
        <ThemedView style={styles.types}>
          {SPACE_TYPES.map((option) => {
            const selected = option === type;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setType(option)}
                style={[
                  styles.type,
                  { backgroundColor: selected ? '#3c87f7' : theme.backgroundElement },
                ]}
              >
                <ThemedText type="smallBold" style={selected ? styles.selectedText : undefined}>
                  {SPACE_TYPE_INFO[option].label}
                </ThemedText>
                <ThemedText
                  type="small"
                  themeColor={selected ? undefined : 'textSecondary'}
                  style={selected ? styles.selectedText : undefined}
                >
                  {SPACE_TYPE_INFO[option].description}
                </ThemedText>
              </Pressable>
            );
          })}
        </ThemedView>
        <FormError message={formError} />
        <PrimaryButton title="إنشاء" onPress={submit} loading={loading} />
      </AuthLayout>
    </>
  );
}

const styles = StyleSheet.create({
  types: { gap: Spacing.two },
  type: { borderRadius: 12, padding: Spacing.three, gap: Spacing.half },
  selectedText: { color: '#ffffff' },
});
