/** What I put on one day. The other's are never here before the sit-down: they are not sent. */
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Dialog, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { longDay } from '@/features/dates/format';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTranslation } from '@/i18n';

import { deleteSitItem } from '../api';
import { useSitDown } from '../use-sit-down';
import { ItemCard } from './item-card';

/** One day of the month, or with `all` everything I added to it. */
export function SitDayScreen({
  spaceId,
  day,
  all = false,
}: {
  spaceId: string;
  day?: string;
  all?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { partnerName } = useCoupleRoom(spaceId);
  const sit = useSitDown(spaceId);
  const [removing, setRemoving] = useState<string | null>(null);
  const shownDay = day ?? sit.today;
  const items = (sit.data?.items ?? []).filter(
    (item) =>
      (all ? item.mine : item.day === shownDay) && (item.slot === 'note' || item.slot === 'face'),
  );
  const open = (path: string) => router.push(`/spaces/${spaceId}/${path}` as Href);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader
        title={all ? t('sit.mine.title') : longDay(shownDay)}
        onBack={() => router.back()}
      />
      {sit.error ? <Banner tone="error" message={sit.error} /> : null}
      {!sit.loading && items.length === 0 ? (
        <AppText color="textSecondary" style={styles.center}>
          {t('sit.day.quiet')}
        </AppText>
      ) : null}
      {items.map((item) => (
        <ItemCard
          key={item.id}
          spaceId={spaceId}
          item={item}
          who={all ? longDay(item.day) : item.mine ? undefined : partnerName}
        >
          {item.mine ? (
            <>
              <AppText variant="caption" color="textSecondary">
                {t(
                  item.shownAt
                    ? 'sit.day.said'
                    : item.shared
                      ? 'sit.day.shared'
                      : 'sit.day.private',
                )}
              </AppText>
              {item.shownAt ? null : (
                <View style={styles.row}>
                  {item.slot === 'note' ? (
                    <Button
                      title={t('common.edit')}
                      variant="secondary"
                      onPress={() => open(`room-sitdown-add?itemId=${item.id}`)}
                    />
                  ) : null}
                  <Button
                    title={t('common.delete')}
                    variant="dangerText"
                    onPress={() => setRemoving(item.id)}
                  />
                </View>
              )}
            </>
          ) : null}
        </ItemCard>
      ))}
      <Button
        title={t('sit.add.title')}
        icon="plus"
        onPress={() => open(`room-sitdown-add?day=${shownDay}`)}
      />
      <Dialog
        visible={removing !== null}
        title={t('sit.day.removeAsk')}
        onDismiss={() => setRemoving(null)}
        actions={[
          { label: t('common.cancel'), onPress: () => setRemoving(null), variant: 'ghost' },
          {
            label: t('common.delete'),
            variant: 'danger',
            onPress: () => {
              const id = removing as string;
              setRemoving(null);
              void sit.run(() => deleteSitItem(id));
            },
          },
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
