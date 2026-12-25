import { useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Icon,
  KeyboardScreen,
  ScreenHeader,
  TextField,
} from '@/components/ui';
import { SOFT_RADIUS } from '@/components/ui/soft';
import { MinTarget, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { createSpace } from '@/features/spaces/api';
import {
  NAME_MAX_LENGTH,
  SPACE_TYPES,
  isInvitable,
  spaceTypeDescription,
  spaceTypeLabel,
  validateSpaceName,
} from '@/features/spaces/logic';
import type { SpaceType } from '@/features/spaces/types';
import { useTheme } from '@/hooks/use-theme';
import { spaceAccent } from '@/lib/space-accent';
import { useTranslation } from '@/i18n/use-translation';
import { refreshSpaces } from '@/lib/query/invalidate';

/** F5: pick Personal, Couple or Group (selectable rows) and a name. Others go on to the invite. */
export default function NewSpaceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const myId = useSession().session?.user.id;
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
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
    if (result.error !== null) {
      setLoading(false);
      setFormError(result.error);
      return;
    }
    // The list is refetched before moving on, so the next screen already finds the new space.
    if (myId) await refreshSpaces(queryClient, myId);
    setLoading(false);
    // A personal space is ready at once; the others show their invite code first.
    if (isInvitable(type)) {
      router.replace(`/spaces/${result.data.id}/invite` as Href);
    } else {
      router.back();
    }
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardScreen
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <ScreenHeader
          title={t('homeR4.createTitle')}
          subtitle={t('homeR4.createSubtitle')}
          onBack={() => router.back()}
        />

        <TextField
          label={t('space.new.name')}
          value={name}
          onChangeText={setName}
          error={nameError}
          maxLength={NAME_MAX_LENGTH}
          returnKeyType="done"
        />

        <View style={styles.types} accessibilityRole="radiogroup">
          <AppText variant="label" color="textSecondary">
            {t('homeR4.typeLabel')}
          </AppText>
          {SPACE_TYPES.map((option) => {
            const selected = option === type;
            const accent = spaceAccent(option, theme);
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${spaceTypeLabel(option)}، ${spaceTypeDescription(option)}`}
                onPress={() => setType(option)}
                style={[styles.type, selected && { backgroundColor: accent.soft }]}
              >
                <View style={styles.typeText}>
                  <AppText variant="heading">{spaceTypeLabel(option)}</AppText>
                  <AppText variant="caption" color={selected ? 'text' : 'textSecondary'}>
                    {spaceTypeDescription(option)}
                  </AppText>
                </View>
                {selected ? <Icon name="check" size={24} color={option} /> : null}
              </Pressable>
            );
          })}
        </View>

        {formError ? <Banner tone="error" message={formError} /> : null}
        <Button
          title={t('space.new.create')}
          size="lg"
          fullWidth
          loading={loading}
          onPress={submit}
        />
      </KeyboardScreen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  types: { gap: Spacing.two },
  type: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    padding: Spacing.snug,
    minHeight: MinTarget + Spacing.three,
    borderRadius: SOFT_RADIUS,
  },
  typeText: { flex: 1 },
});
