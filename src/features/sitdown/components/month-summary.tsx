/** The month as it ends: our picture, how the days felt, the moments and the promises. */
import { StyleSheet, View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { FACE_EMOJI } from '../format';
import type { SitItem, SitPromise } from '../types';
import { ItemCard } from './item-card';
import { PromisesList } from './promises-list';

export function MonthSummary({
  spaceId,
  items,
  promises,
  userId,
  partnerName,
}: {
  spaceId: string;
  /** Everything of the month this phone may read; only what was shown is summed up. */
  items: readonly SitItem[];
  promises: readonly SitPromise[];
  userId: string;
  partnerName: string;
}) {
  const { t } = useTranslation();
  const selfie = items.find((item) => item.slot === 'selfie');
  const shown = items.filter((item) => item.shownAt);
  const faces = (mine: boolean) =>
    shown
      .filter((item) => item.slot === 'face' && item.mine === mine && item.value?.face)
      .map((item) => FACE_EMOJI[item.value!.face!])
      .join(' ');
  const moments = shown.filter((item) => item.value?.category === 'moment');
  return (
    <View style={styles.box}>
      {selfie ? <ItemCard spaceId={spaceId} item={selfie} /> : null}
      {faces(true) || faces(false) ? (
        <Card style={styles.box}>
          <AppText variant="bodyStrong">{t('sit.summary.faces')}</AppText>
          {faces(true) ? <AppText>{`${t('sit.promise.me')}: ${faces(true)}`}</AppText> : null}
          {faces(false) ? <AppText>{`${partnerName}: ${faces(false)}`}</AppText> : null}
        </Card>
      ) : null}
      {moments.map((item) => (
        <ItemCard
          key={item.id}
          spaceId={spaceId}
          item={item}
          who={item.mine ? t('sit.promise.me') : partnerName}
        />
      ))}
      {promises.length ? (
        <PromisesList promises={promises} userId={userId} partnerName={partnerName} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: Spacing.two } });
