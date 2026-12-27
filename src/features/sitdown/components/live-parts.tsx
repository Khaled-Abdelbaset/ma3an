/** The pieces of the sit-down screen: thank-you, my cards, the card on the table, the promise. */
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button, Card, Chip, Dialog, Icon, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { newClientId } from '@/features/room/logic';
import { useTranslation } from '@/i18n';

import { CATEGORY_ICON, categoryLabel, FACE_EMOJI, faceLabel } from '../format';
import { shuffled } from '../logic';
import type { SitItem } from '../types';
import { ItemCard } from './item-card';

const LINE_MAX = 300;

/** One warm line: the thank-you, or the letter to next month. */
export function OneLine({
  ask,
  hint,
  confirm,
  initial = '',
  busy,
  onSave,
}: {
  ask: string;
  hint: string;
  confirm: string;
  initial?: string;
  busy: boolean;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  return (
    <Card style={styles.box}>
      <AppText variant="heading" style={styles.center}>
        {ask}
      </AppText>
      <AppText color="textSecondary" style={styles.center}>
        {hint}
      </AppText>
      <TextField label={ask} value={text} onChangeText={setText} multiline maxLength={LINE_MAX} />
      <Button
        title={confirm}
        size="lg"
        loading={busy}
        disabled={!text.trim()}
        onPress={() => onSave(text.trim())}
      />
    </Card>
  );
}

/** A small line for one of my own unshown cards: enough to know it, to me only. */
function DeckLine({ item }: { item: SitItem }) {
  const { t } = useTranslation();
  const value = item.value;
  const face = item.slot === 'face' ? value?.face : undefined;
  const label = face
    ? `${FACE_EMOJI[face]} ${t(faceLabel(face))}`
    : value?.category
      ? t(categoryLabel(value.category))
      : t('sit.cannotOpen');
  return (
    <View style={styles.line}>
      {value?.category ? <Icon name={CATEGORY_ICON[value.category]} color="coupleText" /> : null}
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{label}</AppText>
        {value?.text ? (
          <AppText color="textSecondary" numberOfLines={2}>
            {value.text}
          </AppText>
        ) : null}
      </View>
      <Icon name={item.shared ? 'eye-outline' : 'lock-outline'} color="textSecondary" />
    </View>
  );
}

/** My turn (or a look at my cards while it is not): private ones ask before they are shown. */
export function Deck({
  cards,
  partnerName,
  onShow,
}: {
  cards: readonly SitItem[];
  partnerName: string;
  /** Absent while it is not my turn. */
  onShow?: (item: SitItem) => void;
}) {
  const { t } = useTranslation();
  const [seed, setSeed] = useState(0);
  const [asking, setAsking] = useState<SitItem | null>(null);
  const ordered = seed ? shuffled(cards, seed) : [...cards];
  const notes = ordered.filter((card) => card.slot === 'note');
  const faces = ordered.filter((card) => card.slot === 'face');
  const open = (card: SitItem) => (card.shared ? onShow?.(card) : setAsking(card));
  const line = (card: SitItem) => (
    <Pressable
      key={card.id}
      disabled={!onShow}
      onPress={() => open(card)}
      accessibilityRole={onShow ? 'button' : undefined}
    >
      <Card>
        <DeckLine item={card} />
      </Card>
    </Pressable>
  );
  return (
    <View style={styles.box}>
      {notes.length > 1 ? (
        <Chip
          label={t('sit.live.shuffle')}
          selected={seed > 0}
          onPress={() => setSeed((current) => (current ? 0 : 1 + Math.floor(Math.random() * 1e6)))}
        />
      ) : null}
      {notes.map(line)}
      {faces.length ? (
        <AppText variant="bodyStrong" color="textSecondary">
          {t('sit.live.myDays')}
        </AppText>
      ) : null}
      {faces.map(line)}
      <Dialog
        visible={!!asking}
        title={t('sit.live.revealAsk', { name: partnerName })}
        message={t('sit.live.revealHint')}
        onDismiss={() => setAsking(null)}
        actions={[
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setAsking(null) },
          {
            label: t('sit.live.reveal', { name: partnerName }),
            onPress: () => {
              const card = asking as SitItem;
              setAsking(null);
              onShow?.(card);
            },
          },
        ]}
      />
    </View>
  );
}

export type Promised = { id: string; ownerId: string | null; text: string };

/** The card both are looking at, and what to do with it. */
export function TableCard({
  spaceId,
  item,
  who,
  userId,
  partnerId,
  partnerName,
  busy,
  onTalked,
  onLater,
  onPromise,
}: {
  spaceId: string;
  item: SitItem;
  who: string;
  userId: string;
  partnerId: string;
  partnerName: string;
  busy: boolean;
  onTalked: () => void;
  onLater: () => void;
  onPromise: (promise: Promised) => void;
}) {
  const { t } = useTranslation();
  const [promising, setPromising] = useState(false);
  const [owner, setOwner] = useState<string | null>(null);
  const [text, setText] = useState(item.value?.text ?? '');
  // The same id on a retry, so a lost answer cannot make two promises.
  const id = useRef(newClientId());
  const owners = [
    { id: userId, label: t('sit.promise.me') },
    { id: partnerId, label: partnerName },
    { id: null, label: t('sit.promise.both') },
  ];
  return (
    <View style={styles.box}>
      <ItemCard spaceId={spaceId} item={item} who={who} />
      <Button title={t('sit.live.talked')} size="lg" loading={busy} onPress={onTalked} />
      <View style={styles.row}>
        <Button
          title={t('sit.live.promise')}
          icon="hand-heart-outline"
          variant="secondary"
          onPress={() => setPromising(true)}
        />
        <Button title={t('sit.live.later')} variant="ghost" onPress={onLater} />
      </View>
      <BottomSheet visible={promising} onDismiss={() => setPromising(false)} keepOnSwipe>
        <AppText variant="heading" style={styles.center}>
          {t('sit.live.promiseAsk')}
        </AppText>
        <View style={styles.row}>
          {owners.map((option) => (
            <Chip
              key={option.label}
              label={option.label}
              selected={owner === option.id}
              onPress={() => setOwner(option.id)}
            />
          ))}
        </View>
        <TextField
          label={t('sit.live.promiseWords')}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={LINE_MAX}
        />
        <Button
          title={t('sit.live.promiseSave')}
          size="lg"
          loading={busy}
          disabled={!text.trim()}
          onPress={() => {
            setPromising(false);
            onPromise({ id: id.current, ownerId: owner, text: text.trim() });
          }}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
