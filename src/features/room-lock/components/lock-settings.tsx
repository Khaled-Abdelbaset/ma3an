import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Icon, ListRow } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTranslation } from '@/i18n';

import type { LockEdit } from '../logic';
import { unlocks, type AnsweredLock } from '../unlock';
import { useLockState } from '../use-lock-state';
import { LockFlow } from './lock-flow';
import { PartnerReset } from './partner-reset';

/** The date lock's part of the Room settings: two rows, each opening its own steps. */
export function LockSettings({ spaceId }: { spaceId: string }) {
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const state = useLockState(spaceId, { poll: false });
  const data = state.data;
  const [editing, setEditing] = useState<LockEdit | null>(null);
  const [saved, setSaved] = useState(false);

  function done(lock: AnsweredLock) {
    // Whoever just chose the answer is not asked for it again today.
    unlocks.unlock(userId, spaceId, lock);
    setEditing(null);
    setSaved(true);
    void state.refetch();
  }

  function open(edit: LockEdit) {
    setSaved(false);
    setEditing(edit);
  }

  const pencil = <Icon name="pencil-outline" size={20} color="textSecondary" />;

  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {t('roomLock.title')}
      </AppText>
      <AppText variant="caption" color="textSecondary">
        {t('roomLock.settings.intro')}
      </AppText>
      {state.error ? <Banner tone="error" message={state.error.message} /> : null}
      {data?.partnerAskedReset ? (
        <PartnerReset spaceId={spaceId} state={data} onDone={done} />
      ) : null}
      {data ? (
        <>
          <ListRow
            style={openRow}
            leading={<Icon name="chat-question-outline" color="coupleText" />}
            title={t('roomLock.settings.question')}
            subtitle={data.question}
            trailing={pencil}
            accessibilityLabel={`${t('common.edit')}: ${t('roomLock.settings.question')}`}
            onPress={() => open('question')}
          />
          {data.hasLock ? (
            <ListRow
              style={openRow}
              leading={<Icon name="calendar-heart" color="coupleText" />}
              title={t('roomLock.settings.answer')}
              subtitle={t('roomLock.settings.secret')}
              trailing={pencil}
              accessibilityLabel={`${t('common.edit')}: ${t('roomLock.settings.answer')}`}
              onPress={() => open('answer')}
            />
          ) : null}
        </>
      ) : null}
      {saved ? <Banner tone="success" message={t('roomLock.settings.saved')} /> : null}
      {editing && data ? (
        <LockFlow
          spaceId={spaceId}
          edit={editing}
          lock={data}
          onClose={() => setEditing(null)}
          onSaved={done}
        />
      ) : null}
    </View>
  );
}

/** A settings row without a fill. */
const openRow = { backgroundColor: 'transparent', paddingHorizontal: 0 } as const;

const styles = StyleSheet.create({ section: { gap: Spacing.two } });
