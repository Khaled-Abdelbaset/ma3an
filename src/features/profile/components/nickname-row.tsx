import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { Field } from '@/features/auth/components/auth-form';

import { setNickname } from '../api';
import { NICKNAME_MAX, validateNickname, type Contact } from '../logic';

/** One person I share a space with: shows their own name and lets me set or clear MY nickname. */
export function NicknameRow({
  contact,
  myId,
  onSaved,
}: {
  contact: Contact;
  myId: string;
  onSaved: (userId: string, nickname: string | null) => void;
}) {
  const [value, setValue] = useState(contact.nickname ?? '');
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const changed = value.trim() !== (contact.nickname ?? '');

  async function save() {
    const found = validateNickname(value);
    setError(found);
    if (found || saving) return;
    setSaving(true);
    const result = await setNickname(myId, contact.userId, value);
    setSaving(false);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    setValue(result.data ?? '');
    onSaved(contact.userId, result.data);
  }

  return (
    <ThemedView style={styles.row}>
      <ThemedText type="smallBold">{contact.name}</ThemedText>
      <Field
        label="اللقب (يراه أنت فقط)"
        value={value}
        onChangeText={setValue}
        error={error}
        maxLength={NICKNAME_MAX + 10}
        placeholder="بدون لقب"
      />
      {changed ? (
        <Pressable accessibilityRole="button" disabled={saving} onPress={save}>
          <ThemedText type="linkPrimary">
            {saving ? 'جارٍ الحفظ…' : value.trim() === '' ? 'حذف اللقب' : 'حفظ اللقب'}
          </ThemedText>
        </Pressable>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.one, paddingVertical: Spacing.two },
});
