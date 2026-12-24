import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  I18nManager,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AppText, Banner, Icon, IconButton } from '@/components/ui';
import { MinTarget, Radius, Spacing, typeStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLanguage, useTranslation } from '@/i18n';
import { numberLineRow } from '@/lib/direction';

import { MESSAGE_MAX } from '../../logic';

/** As the server trims (`edit_message`), so an unchanged message is recognised. */
function trimmed(text: string): string {
  return text.replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, '');
}

/**
 * The composer while a sent message is being edited: what it said, the new words and a check to
 * save them. A failed save keeps the words here; nothing is queued for later.
 */
export function EditComposer({
  original,
  onSave,
  onClose,
}: {
  original: string;
  /** Returns why it failed, already translated, or null. */
  onSave: (text: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [text, setText] = useState(original);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = trimmed(text);
  const off = saving || clean === '';

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  async function submit() {
    if (off) return;
    if (clean === original) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    const failed = await onSave(clean);
    if (failed === null) {
      onClose();
      return;
    }
    setError(failed);
    setSaving(false);
  }

  return (
    <View style={styles.box}>
      {error ? <Banner tone="error" message={error} /> : null}
      <View style={[styles.old, { backgroundColor: theme.surface, borderColor: theme.primary }]}>
        <Icon name="pencil-outline" size={20} color="primary" />
        <View style={styles.flex}>
          <AppText variant="caption" color="primary" accessibilityLiveRegion="polite">
            {t('room.editing')}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={2}>
            {original}
          </AppText>
        </View>
        <IconButton
          icon="close"
          size={20}
          accessibilityLabel={t('room.cancelEdit')}
          onPress={onClose}
        />
      </View>
      <View style={[styles.row, { flexDirection: numberLineRow(I18nManager.isRTL) }]}>
        <TextInput
          autoFocus
          value={text}
          onChangeText={setText}
          multiline
          maxLength={MESSAGE_MAX}
          accessibilityLabel={t('room.inputLabel')}
          maxFontSizeMultiplier={1.6}
          style={[
            typeStyle('body', getLanguage()),
            styles.input,
            { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('room.saveEdit')}
          accessibilityState={{ disabled: off, busy: saving }}
          disabled={off}
          onPress={() => void submit()}
          style={[styles.save, { backgroundColor: theme.primary }, off && styles.off]}
        >
          {saving ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <Icon name="check" size={24} color={theme.onPrimary} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  old: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderStartWidth: 3,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  flex: { flex: 1 },
  row: { alignItems: 'flex-end', gap: Spacing.two },
  input: {
    flex: 1,
    minHeight: MinTarget,
    maxHeight: 120,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.xl,
  },
  save: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.4 },
});
