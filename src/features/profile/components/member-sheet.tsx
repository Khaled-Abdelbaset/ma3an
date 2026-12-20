import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, BottomSheet, Button, Icon, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useKeepPrevious } from '@/hooks/use-keep-previous';
import { useTranslation } from '@/i18n';

import { setNickname } from '../api';
import { isTextChanged, NICKNAME_MAX, validateNickname } from '../logic';

export type SheetMember = {
  userId: string;
  /** The person's own name from their profile (never replaced by my nickname here). */
  name: string;
  avatarUri?: string | null;
  /** MY private nickname for them, or null. */
  nickname: string | null;
};

/**
 * Photo, real name and the field for MY private nickname for this person, with the reminder
 * that only I see it. A nickname belongs to ONE space (`spaceId`): the same person can have another
 * one in my other spaces. Nicknames stay private to their setter (RLS), the sheet only writes mine.
 * An owner of a group also gets "Remove from the space"; a couple never does.
 */
export function MemberSheet({
  member,
  spaceId,
  myId,
  onSaved,
  onRemove,
  onDismiss,
}: {
  /** null closes the sheet. */
  member: SheetMember | null;
  /** The space this sheet was opened from: the nickname is saved for this space only. */
  spaceId: string | undefined;
  myId: string | undefined;
  onSaved: (userId: string, nickname: string | null) => void;
  /** Only passed when I may remove this person (group owner). */
  onRemove?: (userId: string) => void;
  onDismiss: () => void;
}) {
  const shown = useKeepPrevious(member);
  return (
    <BottomSheet visible={member !== null} onDismiss={onDismiss} accessibilityLabel={shown?.name}>
      {shown ? (
        <Body
          key={shown.userId}
          member={shown}
          spaceId={spaceId}
          myId={myId}
          onSaved={onSaved}
          onRemove={onRemove}
        />
      ) : null}
    </BottomSheet>
  );
}

function Body({
  member,
  spaceId,
  myId,
  onSaved,
  onRemove,
}: {
  member: SheetMember;
  spaceId: string | undefined;
  myId: string | undefined;
  onSaved: (userId: string, nickname: string | null) => void;
  onRemove?: (userId: string) => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(member.nickname ?? '');
  const [saved, setSaved] = useState<string | null>(member.nickname);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const changed = isTextChanged(value, saved);

  async function save() {
    const found = validateNickname(value);
    setError(found);
    if (found || saving || !myId || !spaceId) return;
    setSaving(true);
    const result = await setNickname(spaceId, member.userId, value);
    setSaving(false);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    setSaved(result.data);
    setValue(result.data ?? '');
    setJustSaved(true);
    onSaved(member.userId, result.data);
  }

  return (
    <View style={styles.body}>
      <Avatar name={member.name} uri={member.avatarUri} size={96} />
      <AppText variant="heading" accessibilityRole="header" style={styles.center}>
        {member.name}
      </AppText>

      <View style={styles.field}>
        <TextField
          label={t('spaceR12.nickname')}
          value={value}
          onChangeText={(text) => {
            setValue(text);
            setJustSaved(false);
          }}
          error={error}
          maxLength={NICKNAME_MAX + 10}
          placeholder={t('spaceR12.nicknamePlaceholder')}
          returnKeyType="done"
          onSubmitEditing={save}
        />
        <View style={styles.hint}>
          <Icon name="lock-outline" size={14} color="textSecondary" />
          <AppText variant="caption" color="textSecondary">
            {justSaved && !changed ? t('spaceR12.nicknameSaved') : t('nicknames.spaceHint')}
          </AppText>
        </View>
      </View>

      <Button
        title={value.trim() === '' && saved ? t('profile.nickname.clear') : t('common.save')}
        variant={value.trim() === '' && saved ? 'outline' : 'primary'}
        loading={saving}
        disabled={!changed}
        onPress={save}
        fullWidth
      />

      {onRemove ? (
        <Button
          title={t('spaceR12.removeFromSpace')}
          variant="ghost"
          icon="account-remove-outline"
          onPress={() => onRemove(member.userId)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: Spacing.three },
  center: { textAlign: 'center' },
  field: { alignSelf: 'stretch', gap: Spacing.one },
  hint: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
