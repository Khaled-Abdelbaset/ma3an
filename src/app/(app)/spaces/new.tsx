import { Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Icon,
  ScreenHeader,
  TextField,
  type IconName,
} from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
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
import { useTranslation } from '@/i18n/use-translation';

const TYPE_ICONS: Record<SpaceType, IconName> = {
  personal: 'account-outline',
  couple: 'heart-outline',
  group: 'account-group-outline',
};

/** F5: pick Personal, Couple or Group (selectable cards) and a name. Others go on to the invite. */
export default function NewSpaceScreen() {
  const router = useRouter();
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
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
        keyboardShouldPersistTaps="handled"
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
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${spaceTypeLabel(option)}، ${spaceTypeDescription(option)}`}
                onPress={() => setType(option)}
                style={[
                  styles.type,
                  {
                    backgroundColor: selected ? theme.primarySoft : theme.surface,
                    borderColor: selected ? theme.primary : theme.border,
                    borderWidth: selected ? 2 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.typeIcon,
                    { backgroundColor: selected ? theme.primary : theme.backgroundElement },
                  ]}
                >
                  <Icon
                    name={TYPE_ICONS[option]}
                    size={26}
                    color={selected ? 'onPrimary' : 'textSecondary'}
                  />
                </View>
                <View style={styles.typeText}>
                  <AppText variant="heading" color={selected ? 'primaryText' : 'text'}>
                    {spaceTypeLabel(option)}
                  </AppText>
                  <AppText variant="caption" color={selected ? 'primaryText' : 'textSecondary'}>
                    {spaceTypeDescription(option)}
                  </AppText>
                </View>
                <Icon
                  name={selected ? 'check-circle' : 'circle-outline'}
                  size={24}
                  color={selected ? 'primary' : 'border'}
                />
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  types: { gap: Spacing.two },
  type: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    minHeight: MinTarget + Spacing.four,
    borderRadius: Radius.lg,
  },
  typeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeText: { flex: 1 },
});
