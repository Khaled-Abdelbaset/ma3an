import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { PrimaryButton } from '@/features/auth/components/auth-form';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { START_ALIGN } from '@/lib/rtl';

import { setBackgroundColor, setBackgroundPhoto, updateTitle } from '../api';
import { BACKGROUND_COLORS } from '../appearance';
import { validateSpaceName } from '../logic';
import { isPhotoPickerAvailable, pickBackgroundPhoto } from '../photo-picker';
import type { SpaceAppearance } from '../types';

/** F17: any member edits the title and the background (color, or a photo from the gallery). */
export function AppearanceEditor({
  spaceId,
  appearance,
  onChanged,
}: {
  spaceId: string;
  appearance: SpaceAppearance;
  onChanged: () => void;
}) {
  const theme = useTheme();
  // `draft` is what I am typing; null means show the live title (e.g. after another member renames).
  const [draft, setDraft] = useState<string | null>(null);
  const title = draft ?? appearance.title;
  const [busy, setBusy] = useState(false);
  const [titleError, setTitleError] = useState<string | undefined>();

  async function saveTitle() {
    const problem = validateSpaceName(title);
    setTitleError(problem);
    if (problem) return;
    if (title.trim() === appearance.title) {
      setDraft(null);
      return;
    }
    setBusy(true);
    const result = await updateTitle(spaceId, title);
    setBusy(false);
    if (result.error !== null) Alert.alert(t('appearance.nameFailed'), result.error);
    setDraft(null);
    onChanged();
  }

  async function chooseColor(color: string | null) {
    setBusy(true);
    const result = await setBackgroundColor(spaceId, color, appearance.path);
    setBusy(false);
    if (result.error !== null) Alert.alert(t('appearance.colorFailed'), result.error);
    onChanged();
  }

  async function choosePhoto() {
    try {
      const bytes = await pickBackgroundPhoto();
      if (!bytes) return;
      setBusy(true);
      const result = await setBackgroundPhoto(spaceId, bytes, appearance.path);
      setBusy(false);
      if (result.error !== null) Alert.alert(t('appearance.uploadFailed'), result.error);
      onChanged();
    } catch {
      setBusy(false);
      Alert.alert(t('appearance.pickFailed'), t('error.tryAgain'));
    }
  }

  return (
    <ThemedView style={styles.box}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {t('appearance.name')}
      </ThemedText>
      <TextInput
        value={title}
        onChangeText={setDraft}
        onEndEditing={saveTitle}
        maxLength={60}
        accessibilityLabel={t('appearance.name')}
        style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
      />
      {titleError ? <ThemedText style={styles.error}>{titleError}</ThemedText> : null}
      <ThemedText type="smallBold" themeColor="textSecondary">
        {t('appearance.background')}
      </ThemedText>
      <ThemedView style={styles.swatches}>
        {BACKGROUND_COLORS.map((color) => (
          <Pressable
            key={color}
            accessibilityRole="button"
            accessibilityLabel={t('appearance.colorLabel', { color })}
            accessibilityState={{ selected: appearance.color === color && !appearance.path }}
            disabled={busy}
            onPress={() => chooseColor(color)}
            style={[
              styles.swatch,
              { backgroundColor: color },
              appearance.color === color && !appearance.path ? styles.swatchSelected : null,
            ]}
          />
        ))}
      </ThemedView>
      {isPhotoPickerAvailable() ? (
        <PrimaryButton title={t('appearance.photo')} onPress={choosePhoto} loading={busy} />
      ) : null}
      {appearance.color || appearance.path ? (
        <ThemedText
          type="linkPrimary"
          accessibilityRole="button"
          onPress={busy ? undefined : () => chooseColor(null)}
        >
          {t('appearance.none')}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  input: { borderRadius: 12, padding: Spacing.three, fontSize: 16, textAlign: START_ALIGN },
  error: { color: '#C0392B' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: '#9AA0A6' },
  swatchSelected: { borderWidth: 3, borderColor: '#208AEF' },
});
