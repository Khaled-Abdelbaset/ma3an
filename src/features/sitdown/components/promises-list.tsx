/** Our promises: done, or still. Either of us may say. */
import { StyleSheet, View } from 'react-native';

import { AppText, Card, SwitchRow } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { sortPromises } from '../logic';
import type { SitPromise } from '../types';

export function PromisesList({
  promises,
  userId,
  partnerName,
  onDone,
}: {
  promises: readonly SitPromise[];
  userId: string;
  partnerName: string;
  /** Absent: read only. */
  onDone?: (promise: SitPromise, done: boolean) => void;
}) {
  const { t } = useTranslation();
  const who = (ownerId: string | null) =>
    ownerId === null
      ? t('sit.promise.both')
      : ownerId === userId
        ? t('sit.promise.me')
        : partnerName;
  return (
    <View style={styles.list}>
      {sortPromises(promises).map((promise) => (
        <Card key={promise.id} style={styles.card}>
          <AppText variant="bodyStrong">{promise.text ?? t('sit.cannotOpen')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {who(promise.ownerId)}
          </AppText>
          {onDone ? (
            <SwitchRow
              title={t(promise.doneAt ? 'sit.promise.done' : 'sit.promise.still')}
              value={!!promise.doneAt}
              onValueChange={(done) => onDone(promise, done)}
            />
          ) : (
            <AppText color="coupleText">
              {t(promise.doneAt ? 'sit.promise.done' : 'sit.promise.still')}
            </AppText>
          )}
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  card: { gap: Spacing.one },
});
