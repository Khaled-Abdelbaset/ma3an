import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Chip,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useConsents } from '@/features/privacy/use-consents';
import { newClientId } from '@/features/room/logic';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import {
  LABEL_MAX,
  PRESETS,
  checkedIn,
  currentOf,
  expiryMinutes,
  validateCustom,
  type CustomProblem,
} from '../logic';
import type { ExpiryChoice, Status, StatusContent } from '../types';
import { useStatusActions } from '../use-statuses';

const CUSTOM = 'custom';
const QUICK_EMOJIS = ['🥰', '🤒', '☕', '🚗', '🍽️', '🏋️'] as const;
const EXPIRY: ExpiryChoice[] = ['none', 'hour', 'fourHours', 'today'];

/**
 * MA3-182: pick how I feel. "Set" shows it on the room and the home; "Send" also posts it in the
 * room as a status sticker. Either one is today's mood check-in. Sharing needs the `mood_sharing`
 * consent, asked for here the first time.
 */
export function MoodSheet({
  visible,
  spaceId,
  userId,
  rows,
  now,
  canSend,
  onDismiss,
}: {
  visible: boolean;
  spaceId: string;
  userId: string;
  rows: Status[];
  now: number;
  /** False while I am alone in the space: there is nobody to send to. */
  canSend: boolean;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { consents, loaded, error: consentError, change } = useConsents();
  const { save, clear } = useStatusActions(spaceId);
  const mine = currentOf(rows, userId, now);

  const [choice, setChoice] = useState<string | null>(null);
  const [emoji, setEmoji] = useState('');
  const [label, setLabel] = useState('');
  const [expiry, setExpiry] = useState<ExpiryChoice>('none');
  const [problem, setProblem] = useState<CustomProblem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'set' | 'send' | null>(null);
  // One client id per thing being saved, so "try again" after a lost answer is a retry.
  const attempt = useRef<{ what: string; clientId: string } | null>(null);

  // Start from my status each time the sheet opens (and only then).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setChoice(mine ? (mine.preset_id ?? CUSTOM) : null);
      setEmoji(mine?.emoji ?? '');
      setLabel(mine?.label ?? '');
      setExpiry('none');
      setProblem(null);
      setError(null);
    }
  }

  const sharingOff = loaded && !consents.mood_sharing;

  async function submit(send: boolean) {
    if (choice === null) return;
    let content: StatusContent;
    if (choice === CUSTOM) {
      const issue = validateCustom(emoji, label);
      setProblem(issue);
      if (issue) return;
      content = { emoji: emoji.trim(), label: label.trim() };
    } else {
      content = { presetId: choice };
    }
    const minutes = expiryMinutes(expiry);
    const what = JSON.stringify([content, expiry, send]);
    if (attempt.current?.what !== what) attempt.current = { what, clientId: newClientId() };
    setBusy(send ? 'send' : 'set');
    const failed = await save({
      clientId: attempt.current.clientId,
      day: toLocalDateString(),
      content,
      minutes,
      send,
    });
    setBusy(null);
    setError(failed);
    if (failed) return;
    attempt.current = null;
    onDismiss();
  }

  async function remove() {
    setError(null);
    const failed = await clear();
    if (failed) setError(failed);
    else onDismiss();
  }

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      accessibilityLabel={t('mood.title')}
      keepOnSwipe={busy !== null}
      keyboardAware
    >
      <AppText variant="title">{t('mood.title')}</AppText>
      <AppText variant="caption" color="textSecondary">
        {t(checkedIn(rows, userId, toLocalDateString()) ? 'mood.checkedIn' : 'mood.notCheckedIn')}
      </AppText>

      {sharingOff ? (
        <View style={[styles.consent, { backgroundColor: theme.coupleSoft }]}>
          <AppText variant="body" color="coupleText">
            {t('mood.consentNeeded')}
          </AppText>
          <Button
            title={t('mood.consentAllow')}
            size="md"
            onPress={() => void change('mood_sharing', true)}
          />
        </View>
      ) : null}
      {consentError ? <Banner tone="error" message={consentError} /> : null}

      <View style={styles.wrap}>
        {PRESETS.map((preset) => (
          <Chip
            key={preset.id}
            label={`${preset.emoji} ${t(`mood.preset.${preset.id}`)}`}
            selected={choice === preset.id}
            onPress={() => setChoice(preset.id)}
          />
        ))}
        <Chip
          label={t('mood.custom')}
          icon="pencil-outline"
          selected={choice === CUSTOM}
          onPress={() => setChoice(CUSTOM)}
        />
      </View>

      {choice === CUSTOM ? (
        <>
          <View style={styles.wrap}>
            {QUICK_EMOJIS.map((quick) => (
              <Pressable
                key={quick}
                accessibilityRole="button"
                accessibilityLabel={quick}
                accessibilityState={{ selected: emoji === quick }}
                onPress={() => {
                  setEmoji(quick);
                  setProblem(null);
                }}
                style={[
                  styles.emoji,
                  { borderColor: emoji === quick ? theme.primary : theme.border },
                ]}
              >
                <AppText variant="heading">{quick}</AppText>
              </Pressable>
            ))}
          </View>
          <TextField
            label={t('mood.emojiLabel')}
            value={emoji}
            onChangeText={(value) => {
              setEmoji(value);
              setProblem(null);
            }}
            error={problem === 'emoji' ? t('mood.err.emoji') : undefined}
          />
          <TextField
            label={t('mood.textLabel')}
            value={label}
            onChangeText={(value) => {
              setLabel(value);
              setProblem(null);
            }}
            maxLength={LABEL_MAX + 10}
            error={
              problem === 'label'
                ? t('mood.err.label')
                : problem === 'labelTooLong'
                  ? t('mood.err.labelTooLong', { max: LABEL_MAX })
                  : undefined
            }
          />
        </>
      ) : null}

      <AppText variant="label" color="textSecondary">
        {t('mood.expiryLabel')}
      </AppText>
      <SegmentedControl
        accessibilityLabel={t('mood.expiryLabel')}
        options={EXPIRY.map((value) => ({ value, label: t(`mood.expiry.${value}`) }))}
        value={expiry}
        onChange={setExpiry}
      />

      {error ? <Banner tone="error" message={error} /> : null}
      <Button
        title={t('mood.set')}
        onPress={() => void submit(false)}
        loading={busy === 'set'}
        disabled={choice === null || sharingOff || busy !== null}
      />
      <Button
        title={t('mood.send')}
        variant="secondary"
        onPress={() => void submit(true)}
        loading={busy === 'send'}
        disabled={choice === null || sharingOff || !canSend || busy !== null}
      />
      {mine ? (
        <Button
          title={t('mood.remove')}
          variant="ghost"
          onPress={() => void remove()}
          disabled={busy !== null}
        />
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  emoji: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: Radius.lg,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consent: { borderRadius: Radius.lg, padding: Spacing.snug, gap: Spacing.two },
});
