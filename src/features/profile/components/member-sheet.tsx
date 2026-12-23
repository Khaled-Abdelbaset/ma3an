import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, BottomSheet, Button, Icon, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { RemindButton } from '@/features/pings/components/remind-button';
import { useKeepPrevious } from '@/hooks/use-keep-previous';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadNicknameForMe, setNickname } from '../api';
import { isTextChanged, NICKNAME_MAX, nicknameUpdatedHint, validateNickname } from '../logic';

/** While the sheet is open, how often to look again for what my partner calls me (no Realtime). */
const FOR_ME_REFRESH_MS = 30 * 1000;

export type SheetMember = {
  userId: string;
  /** The person's own name from their profile (never replaced by my nickname here). */
  name: string;
  avatarUri?: string | null;
  /** MY private nickname for them, or null. */
  nickname: string | null;
};

/**
 * Photo, real name and the field for MY nickname for this person. A nickname belongs to ONE space
 * (`spaceId`): the same person can have another one in my other spaces. In a group or personal
 * space it is private to me. In a COUPLE space my partner sees it too, and the sheet also shows,
 * read-only, what my partner calls me and when they last changed it (QA #45). The sheet only ever
 * writes mine. An owner of a group also gets "Remove from the space"; a couple never does.
 */
export function MemberSheet({
  member,
  spaceId,
  isCouple = false,
  myId,
  onSaved,
  onRemove,
  canRemind = false,
  onDismiss,
}: {
  /** null closes the sheet. */
  member: SheetMember | null;
  /** The space this sheet was opened from: the nickname is saved for this space only. */
  spaceId: string | undefined;
  /** A couple space: both partners see the nicknames they give each other. */
  isCouple?: boolean;
  myId: string | undefined;
  onSaved: (userId: string, nickname: string | null) => void;
  /** Only passed when I may remove this person (group owner). */
  onRemove?: (userId: string) => void;
  /** This member still has habits to do today, so I may remind them (MA3-183). */
  canRemind?: boolean;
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
          isCouple={isCouple}
          myId={myId}
          onSaved={onSaved}
          onRemove={onRemove}
          canRemind={canRemind}
        />
      ) : null}
    </BottomSheet>
  );
}

function Body({
  member,
  spaceId,
  isCouple,
  myId,
  onSaved,
  onRemove,
  canRemind,
}: {
  member: SheetMember;
  spaceId: string | undefined;
  isCouple: boolean;
  myId: string | undefined;
  onSaved: (userId: string, nickname: string | null) => void;
  onRemove?: (userId: string) => void;
  canRemind: boolean;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(member.nickname ?? '');
  const [saved, setSaved] = useState<string | null>(member.nickname);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const changed = isTextChanged(value, saved);

  // What my partner calls me. Fetched fresh each time the sheet opens, when the app comes back to
  // the front, and every 30 s while the sheet is open, so a change shows without Realtime.
  const forMeEnabled = isCouple && !!myId && !!spaceId;
  const forMe = useQuery({
    queryKey: queryKeys.nicknameForMe(myId ?? '', spaceId ?? '', member.userId),
    queryFn: async () =>
      unwrap(await loadNicknameForMe(spaceId as string, member.userId, myId as string)),
    enabled: forMeEnabled,
    ...cacheOptions('nicknameForMe'),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchInterval: FOR_ME_REFRESH_MS,
  });
  const theirs = forMeEnabled ? (forMe.data ?? null) : null;
  const hint = nicknameUpdatedHint(theirs?.updatedAt);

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
          label={isCouple ? t('nicknames.youCall', { name: member.name }) : t('spaceR12.nickname')}
          value={value}
          onChangeText={(text) => {
            setValue(text);
            setJustSaved(false);
          }}
          error={error}
          maxLength={NICKNAME_MAX + 10}
          placeholder={
            isCouple ? t('nicknames.couplePlaceholder') : t('spaceR12.nicknamePlaceholder')
          }
          returnKeyType="done"
          onSubmitEditing={save}
        />
        <View style={styles.hint}>
          <Icon name="lock-outline" size={14} color="textSecondary" />
          <AppText variant="caption" color="textSecondary">
            {justSaved && !changed
              ? t('spaceR12.nicknameSaved')
              : isCouple
                ? t('nicknames.coupleHint')
                : t('nicknames.spaceHint')}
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

      {theirs ? (
        <View style={styles.forMe} accessible>
          <AppText variant="caption" color="textSecondary">
            {t('nicknames.callsYou', { name: member.name })}
          </AppText>
          <AppText variant="bodyStrong">{theirs.nickname}</AppText>
          {hint ? (
            <AppText variant="caption" color="primary">
              {hint === 'justNow' ? t('nicknames.updatedJustNow') : t('nicknames.updatedToday')}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {canRemind && spaceId ? <RemindButton spaceId={spaceId} memberId={member.userId} /> : null}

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
  forMe: { alignSelf: 'stretch', gap: Spacing.half },
});
