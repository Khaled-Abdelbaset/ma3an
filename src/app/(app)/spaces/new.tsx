import { useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  KeyboardScreen,
  OptionRow,
  TextField,
  WarmButton,
  WarmScreen,
  WarmTitle,
  type IconName,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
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
import { useTranslation } from '@/i18n/use-translation';
import { refreshSpaces } from '@/lib/query/invalidate';

const TYPE_ICON: Record<SpaceType, IconName> = {
  personal: 'account-outline',
  couple: 'heart-outline',
  group: 'account-group-outline',
};

/** F5: pick Personal, Couple or Group (selectable rows) and a name. Others go on to the invite. */
export default function NewSpaceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const myId = useSession().session?.user.id;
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
      <WarmScreen>
        <KeyboardScreen
          style={styles.clear}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
          ]}
        >
          <WarmTitle
            title={t('homeR4.createTitle')}
            subtitle={t('homeR4.createSubtitle')}
            onBack={() => router.back()}
          />

          <TextField
            soft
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
            {SPACE_TYPES.map((option) => (
              <OptionRow
                key={option}
                icon={TYPE_ICON[option]}
                title={spaceTypeLabel(option)}
                detail={spaceTypeDescription(option)}
                selected={option === type}
                onPress={() => setType(option)}
              />
            ))}
          </View>

          {formError ? <Banner tone="error" message={formError} /> : null}
          <WarmButton title={t('space.new.create')} loading={loading} onPress={submit} />
        </KeyboardScreen>
      </WarmScreen>
    </>
  );
}

const styles = StyleSheet.create({
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  types: { gap: Spacing.two },
});
