import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Banner,
  Button,
  Chip,
  GuidedStep,
  Icon,
  ListRow,
  TextField,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { setNickname } from '@/features/profile/api';
import { NICKNAME_MAX } from '@/features/profile/logic';
import { useTranslation, type MessageKey } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

const SUGGESTIONS: MessageKey[] = [
  'roomSettings.suggest.love',
  'roomSettings.suggest.honey',
  'roomSettings.suggest.sweetheart',
  'roomSettings.suggest.heart',
];

type Props = {
  spaceId: string;
  partnerId: string;
  userId: string;
  /** The name I call my partner, which they see too, or empty for their own name. */
  saved: string;
};

/** The nickname's part of the Room settings: one row, one step. */
export function NicknameSettings({ spaceId, partnerId, userId, saved }: Props) {
  const client = useQueryClient();
  const { t } = useTranslation();
  /** Null while the step is closed. */
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(name: string) {
    setBusy(true);
    setError(null);
    const result = await setNickname(spaceId, partnerId, name);
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    void client.invalidateQueries({ queryKey: queryKeys.peopleOf(userId, spaceId) });
    setDraft(null);
  }

  function close() {
    if (busy) return;
    setError(null);
    setDraft(null);
  }

  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {t('roomSettings.nickname')}
      </AppText>
      <ListRow
        style={openRow}
        leading={<Icon name="heart-outline" color="coupleText" />}
        title={saved || t('roomSettings.noNickname')}
        subtitle={t('roomSettings.nicknameHint')}
        trailing={<Icon name="pencil-outline" size={20} color="textSecondary" />}
        accessibilityLabel={`${t('common.edit')}: ${t('roomSettings.nickname')}`}
        onPress={() => setDraft(saved)}
      />
      {draft !== null ? (
        <GuidedStep
          title={t('roomSettings.nickname')}
          icon="heart-outline"
          heading={t('roomSettings.nicknameAsk')}
          hint={t('roomSettings.nicknameHint')}
          onBack={close}
        >
          <View style={styles.chips}>
            {SUGGESTIONS.map((key) => (
              <Chip
                key={key}
                label={t(key)}
                selected={draft === t(key)}
                onPress={() => setDraft(t(key))}
              />
            ))}
          </View>
          <TextField
            label={t('roomSettings.nicknameOwn')}
            value={draft}
            onChangeText={setDraft}
            maxLength={NICKNAME_MAX}
          />
          {error ? <Banner tone="error" message={error} /> : null}
          <Button
            title={t('common.save')}
            fullWidth
            size="lg"
            loading={busy}
            disabled={!draft.trim()}
            onPress={() => void save(draft)}
          />
          {saved ? (
            <Button
              title={t('roomSettings.ownName')}
              variant="ghost"
              disabled={busy}
              onPress={() => void save('')}
            />
          ) : null}
        </GuidedStep>
      ) : null}
    </View>
  );
}

/** A settings row without a fill. */
const openRow = { backgroundColor: 'transparent', paddingHorizontal: 0 } as const;

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
