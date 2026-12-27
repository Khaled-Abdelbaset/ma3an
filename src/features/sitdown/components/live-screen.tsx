/** The sit-down: each on their own phone, the same card on both at the same time. */
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Dialog, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTranslation } from '@/i18n';
import { newClientId } from '@/features/room/logic';

import {
  addSitItem,
  endSit,
  newAttempt,
  passSitTurn,
  promiseSitCard,
  setPromiseDone,
  settleSitCard,
  showSitCard,
  startSit,
} from '../api';
import { liveStep, myDeck, sortPromises } from '../logic';
import { useSitDown } from '../use-sit-down';
import { Closing } from './closing';
import { ItemCard } from './item-card';
import { Deck, OneLine, TableCard } from './live-parts';
import { PromisesList } from './promises-list';

export function SitLiveScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { partnerId = '', partnerName } = useCoupleRoom(spaceId);
  const sit = useSitDown(spaceId);
  const [ending, setEnding] = useState(false);
  const thanksAttempt = useRef(newAttempt());
  const nextId = useRef(newClientId());
  const joined = useRef<string | null>(null);

  const data = sit.data;
  const cycle = data?.cycle ?? null;
  const items = data?.items ?? [];
  const userId = data?.userId ?? '';
  const step = cycle ? liveStep(cycle, items, userId) : null;

  // Ended (by either of us): the month this screen was on is now the previous one.
  useEffect(() => {
    if (cycle?.startedAt) joined.current = cycle.id;
    if (joined.current && data?.previous?.id === joined.current) {
      router.replace(`/spaces/${spaceId}/room-sitdown-walk?cycleId=${joined.current}` as Href);
      joined.current = null;
    }
  }, [cycle?.id, cycle?.startedAt, data?.previous?.id, router, spaceId]);

  const card = items.find((item) => item.id === cycle?.cardId);
  const thanks = items.filter((item) => item.slot === 'thanks');
  const deck = myDeck(items);
  const whose = (mine: boolean) => (mine ? t('sit.promise.me') : partnerName);
  const iAmDone = !!cycle?.doneUsers.includes(userId);
  const promises = data?.promises ?? [];

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.six },
      ]}
    >
      <ScreenHeader title={data?.settings?.title ?? t('sit.title')} onBack={() => router.back()} />
      {sit.error ? <Banner tone="error" message={sit.error} /> : null}
      {sit.loading ? <ActivityIndicator /> : null}

      {cycle && step === 'start' ? (
        <>
          <Button
            title={t('sit.main.start', { title: data?.settings?.title ?? t('sit.title') })}
            size="lg"
            loading={sit.busy}
            onPress={() => void sit.run(() => startSit(cycle.id))}
          />
        </>
      ) : null}

      {step === 'thanks' ? (
        <>
          {/* Last month first: what did we promise, and did it happen? */}
          {promises.length ? (
            <>
              <AppText variant="heading">{t('sit.live.lastPromises')}</AppText>
              <PromisesList
                promises={sortPromises(promises)}
                userId={userId}
                partnerName={partnerName}
                onDone={(promise, done) =>
                  void sit.run(() => setPromiseDone(promise.id, done)).then(() => sit.remind())
                }
              />
            </>
          ) : null}
          {(data?.letters ?? []).map((letter) => (
            <ItemCard key={letter.id} spaceId={spaceId} item={letter} who={whose(letter.mine)} />
          ))}
          <OneLine
            ask={t('sit.live.thanksAsk', { name: partnerName })}
            hint={t('sit.live.thanksHint')}
            confirm={t('sit.live.thanksSay')}
            busy={sit.busy}
            onSave={(text) =>
              void sit.run(() =>
                addSitItem(
                  spaceId,
                  { slot: 'thanks', day: sit.today, shared: true, value: { text } },
                  thanksAttempt.current,
                ),
              )
            }
          />
        </>
      ) : null}

      {step && step !== 'thanks' && step !== 'start' && step !== 'card'
        ? thanks.map((item) => (
            <ItemCard key={item.id} spaceId={spaceId} item={item} who={whose(item.mine)} />
          ))
        : null}

      {step === 'thanksWait' ? (
        <AppText style={styles.center}>{t('sit.live.thanksWait', { name: partnerName })}</AppText>
      ) : null}

      {cycle && step === 'card' ? (
        card ? (
          <TableCard
            key={card.id}
            spaceId={spaceId}
            item={card}
            who={whose(card.mine)}
            userId={userId}
            partnerId={partnerId}
            partnerName={partnerName}
            busy={sit.busy}
            onTalked={() => void sit.run(() => settleSitCard(cycle.id, card.id, 'talked'))}
            onLater={() => void sit.run(() => settleSitCard(cycle.id, card.id, 'later'))}
            onPromise={(promise) =>
              void sit
                .run(() => promiseSitCard(spaceId, cycle.id, card.id, promise))
                .then((done) => done && sit.remind())
            }
          />
        ) : (
          <ActivityIndicator />
        )
      ) : null}

      {cycle && step === 'myTurn' ? (
        <>
          <AppText variant="heading" style={styles.center}>
            {t('sit.live.myTurn')}
          </AppText>
          {deck.length === 0 ? (
            <AppText color="textSecondary" style={styles.center}>
              {t('sit.live.emptyDeck')}
            </AppText>
          ) : null}
          <Deck
            cards={deck}
            partnerName={partnerName}
            onShow={(item) => void sit.run(() => showSitCard(cycle.id, item.id))}
          />
        </>
      ) : null}

      {step === 'theirTurn' ? (
        <>
          <AppText variant="heading" style={styles.center}>
            {t('sit.live.theirTurn', { name: partnerName })}
          </AppText>
          <Deck cards={deck} partnerName={partnerName} />
        </>
      ) : null}

      {cycle && (step === 'myTurn' || step === 'theirTurn') ? (
        <View style={styles.row}>
          <Button
            title={t('sit.add.title')}
            icon="plus"
            variant="ghost"
            onPress={() => router.push(`/spaces/${spaceId}/room-sitdown-add` as Href)}
          />
          <Button
            title={t(iAmDone ? 'sit.live.notDone' : 'sit.live.done')}
            variant="secondary"
            onPress={() => void sit.run(() => passSitTurn(cycle.id, !iAmDone))}
          />
        </View>
      ) : null}

      {cycle && step === 'closing' ? (
        <>
          {iAmDone ? (
            <Button
              title={t('sit.live.notDone')}
              variant="ghost"
              onPress={() => void sit.run(() => passSitTurn(cycle.id, false))}
            />
          ) : null}
          <Closing
            spaceId={spaceId}
            today={sit.today}
            items={items}
            busy={sit.busy}
            run={sit.run}
            onBring={(item) => void sit.run(() => showSitCard(cycle.id, item.id))}
            onEnd={() => setEnding(true)}
          />
        </>
      ) : null}

      <Dialog
        visible={ending}
        title={t('sit.close.endAsk')}
        message={t('sit.close.endHint')}
        onDismiss={() => setEnding(false)}
        actions={[
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setEnding(false) },
          {
            label: t('sit.close.end'),
            onPress: () => {
              setEnding(false);
              const day = data?.settings?.dayOfMonth;
              if (!cycle || !day) return;
              void sit
                .run(() => endSit(cycle, day, nextId.current))
                .then((done) => done && sit.remind());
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
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
});
