import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n/use-translation';

import { setNickname } from '../api';
import { isTextChanged, NICKNAME_MAX, validateNickname, type Contact } from '../logic';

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
  const { t } = useTranslation();
  const [value, setValue] = useState(contact.nickname ?? '');
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const changed = isTextChanged(value, contact.nickname);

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
    <View style={styles.row}>
      <View style={styles.person}>
        <Avatar name={contact.name} size={40} />
        <AppText variant="bodyStrong" style={styles.name} numberOfLines={1}>
          {contact.name}
        </AppText>
      </View>
      <TextField
        label={t('profile.nickname.label')}
        value={value}
        onChangeText={setValue}
        error={error}
        maxLength={NICKNAME_MAX + 10}
        placeholder={t('profile.nickname.placeholder')}
      />
      {changed ? (
        <Button
          title={value.trim() === '' ? t('profile.nickname.clear') : t('profile.nickname.save')}
          variant={value.trim() === '' ? 'outline' : 'secondary'}
          loading={saving}
          onPress={save}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.two },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { flex: 1 },
});
