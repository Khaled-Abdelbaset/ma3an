import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, TextField } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import { setBackgroundColor, setBackgroundPhoto, updateTitle } from '../api';
import { BACKGROUND_COLORS, readableTextColor, resolveBackground } from '../appearance';
import { validateSpaceName } from '../logic';
import { isPhotoPickerAvailable, pickBackgroundPhoto } from '../photo-picker';
import type { SpaceAppearance } from '../types';
import { ColorPicker } from './color-picker';
import { SpaceBackground } from './space-background';

/**
 * F17: any member edits the title and the background (color, or a photo from the gallery).
 * With `showPreview` it draws a live preview of the space header, following the name being typed
 * and the swatch just tapped (before the server answers).
 */
export function AppearanceEditor({
  spaceId,
  appearance,
  onChanged,
  photoUrl = null,
  showPreview = false,
}: {
  spaceId: string;
  appearance: SpaceAppearance;
  onChanged: () => void | Promise<void>;
  /** Signed link of the current photo background, for the preview. */
  photoUrl?: string | null;
  showPreview?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  // `draft` is what I am typing; null means show the live title (e.g. after another member renames).
  const [draft, setDraft] = useState<string | null>(null);
  const title = draft ?? appearance.title;
  const [busy, setBusy] = useState(false);
  const [titleError, setTitleError] = useState<string | undefined>();
  // The swatch just tapped, shown at once while the change is saved: `null` means "no background".
  // The custom colour picker is open; the colour being dragged shows in `optimistic` until saved.
  const [pickerOpen, setPickerOpen] = useState(false);
  const [optimistic, setOptimistic] = useState<{ color: string | null } | null>(null);

  const shownColor = optimistic ? optimistic.color : appearance.color;
  const shownPath = optimistic ? null : appearance.path;
  const background = resolveBackground(shownColor, shownPath);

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
    setPickerOpen(false);
    setOptimistic({ color });
    setBusy(true);
    const result = await setBackgroundColor(spaceId, color, appearance.path);
    if (result.error !== null) Alert.alert(t('appearance.colorFailed'), result.error);
    await onChanged();
    setOptimistic(null);
    setBusy(false);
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

  const previewText = background.kind === 'none' ? theme.text : background.text;
  const hasBackground = !!shownColor || !!shownPath;
  // A saved colour that is not one of the fixed swatches was picked with the wheel.
  const isCustom =
    !!shownColor && !shownPath && !(BACKGROUND_COLORS as readonly string[]).includes(shownColor);

  return (
    <View style={styles.box}>
      {showPreview ? (
        <View style={styles.group}>
          <AppText variant="label" color="textSecondary">
            {t('forms.settings.preview')}
          </AppText>
          <SpaceBackground
            background={background}
            photoUrl={optimistic ? null : photoUrl}
            style={[
              styles.preview,
              background.kind === 'none' && {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.border,
                borderWidth: 1,
              },
            ]}
          >
            <AppText variant="title" style={{ color: previewText }} numberOfLines={2}>
              {title.trim() || appearance.title}
            </AppText>
          </SpaceBackground>
        </View>
      ) : null}

      <TextField
        label={t('appearance.name')}
        value={title}
        onChangeText={setDraft}
        onEndEditing={saveTitle}
        maxLength={60}
        error={titleError}
      />

      <View style={styles.group}>
        <AppText variant="label" color="textSecondary">
          {t('appearance.background')}
        </AppText>
        <View style={styles.swatches}>
          {BACKGROUND_COLORS.map((color) => {
            const selected = shownColor === color && !shownPath;
            return (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={t('appearance.colorLabel', { color })}
                accessibilityState={{ selected }}
                disabled={busy}
                onPress={() => chooseColor(color)}
                style={[
                  styles.swatch,
                  { backgroundColor: color, borderColor: selected ? theme.primary : theme.border },
                  selected && styles.swatchSelected,
                ]}
              >
                {selected ? <Icon name="check" size={22} color={readableTextColor(color)} /> : null}
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('appearance.custom')}
            accessibilityState={{ selected: isCustom || pickerOpen, expanded: pickerOpen }}
            disabled={busy}
            onPress={() => setPickerOpen((open) => !open)}
            style={[
              styles.swatch,
              {
                backgroundColor: isCustom && shownColor ? shownColor : theme.backgroundElement,
                borderColor: isCustom || pickerOpen ? theme.primary : theme.border,
              },
              (isCustom || pickerOpen) && styles.swatchSelected,
            ]}
          >
            <Icon
              name="palette-outline"
              size={22}
              color={isCustom && shownColor ? readableTextColor(shownColor) : 'text'}
            />
          </Pressable>
        </View>
        {pickerOpen ? (
          <View style={styles.picker}>
            <ColorPicker
              color={shownColor ?? BACKGROUND_COLORS[2]}
              onChange={(color) => setOptimistic({ color })}
            />
            <View style={styles.actions}>
              <Button
                title={t('appearance.useColor')}
                icon="check"
                loading={busy}
                onPress={() => chooseColor(optimistic?.color ?? appearance.color)}
              />
              <Button
                title={t('common.cancel')}
                variant="ghost"
                disabled={busy}
                onPress={() => {
                  setOptimistic(null);
                  setPickerOpen(false);
                }}
              />
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        {isPhotoPickerAvailable() ? (
          <Button
            title={t('appearance.photo')}
            icon="image-outline"
            variant="secondary"
            onPress={choosePhoto}
            loading={busy}
          />
        ) : null}
        {hasBackground ? (
          <Button
            title={t('appearance.none')}
            variant="ghost"
            disabled={busy}
            onPress={() => chooseColor(null)}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three },
  group: { gap: Spacing.two },
  preview: {
    flex: 0,
    minHeight: 96,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    padding: Spacing.three,
    justifyContent: 'center',
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  swatch: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: { borderWidth: 3 },
  picker: { gap: Spacing.three, marginTop: Spacing.two },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
