import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button, Icon, TextField } from '@/components/ui';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { setSpaceStatus } from '../api';
import {
  DEFAULT_TONE,
  STATUS_ICON_KEYS,
  STATUS_ICONS,
  STATUS_MAX_LENGTH,
  STATUS_TONES,
  STATUS_TONE_KEYS,
  sameStatus,
  validateStatusText,
  type SpaceStatus,
  type StatusIcon,
  type StatusTone,
} from '../status';

/**
 * MA3-32: any member sets the shared line under the names: a few words, an icon and a colour,
 * or goes back to the automatic streak. The change reaches every phone through the spaces
 * Realtime subscription (`onSaved` also reloads this one at once).
 */
export function StatusSheet({
  visible,
  spaceId,
  current,
  onDismiss,
  onSaved,
}: {
  visible: boolean;
  spaceId: string;
  /** The saved custom status, or null while the automatic streak shows. */
  current: SpaceStatus | null;
  onDismiss: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [text, setText] = useState('');
  const [icon, setIcon] = useState<StatusIcon>('flame');
  const [tone, setTone] = useState<StatusTone>(DEFAULT_TONE);
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  // Start from what is saved each time the sheet opens (and only then: a live change from
  // someone else must not wipe what I am typing).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setText(current?.text ?? '');
      setIcon(current?.icon ?? 'flame');
      setTone(current?.tone ?? DEFAULT_TONE);
      setProblem(undefined);
    }
  }

  async function save(next: SpaceStatus | null) {
    setBusy(true);
    const result = await setSpaceStatus(spaceId, next);
    setBusy(false);
    if (result.error !== null) {
      setProblem(t('status.failed'));
      return;
    }
    await onSaved();
    onDismiss();
  }

  function onSave() {
    const issue = validateStatusText(text);
    if (issue) {
      setProblem(
        issue === 'empty'
          ? t('status.empty')
          : t('status.tooLong', { max: formatNumber(STATUS_MAX_LENGTH) }),
      );
      return;
    }
    const next: SpaceStatus = { text: text.trim(), icon, tone };
    if (sameStatus(next, current)) {
      onDismiss();
      return;
    }
    void save(next);
  }

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      accessibilityLabel={t('status.title')}
      keepOnSwipe={busy}
      keyboardAware
    >
      <AppText variant="title">{t('status.title')}</AppText>
      <TextField
        label={t('status.textLabel')}
        helper={t('status.hint')}
        placeholder={t('status.textPlaceholder')}
        value={text}
        onChangeText={(value) => {
          setText(value);
          setProblem(undefined);
        }}
        maxLength={STATUS_MAX_LENGTH + 10}
        error={problem}
        returnKeyType="done"
        onSubmitEditing={onSave}
      />

      <AppText variant="label" color="textSecondary">
        {t('status.iconLabel')}
      </AppText>
      <View style={styles.grid}>
        {STATUS_ICON_KEYS.map((key) => {
          const selected = key === icon;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={t(`status.icon.${key}` as MessageKey)}
              accessibilityState={{ selected }}
              onPress={() => setIcon(key)}
              style={[
                styles.cell,
                {
                  backgroundColor: selected ? theme[STATUS_TONES[tone].soft] : theme.surfaceSoft,
                  borderColor: selected ? theme[STATUS_TONES[tone].color] : theme.border,
                },
              ]}
            >
              <Icon
                name={STATUS_ICONS[key]}
                size={24}
                color={selected ? STATUS_TONES[tone].color : 'textSecondary'}
              />
            </Pressable>
          );
        })}
      </View>

      <AppText variant="label" color="textSecondary">
        {t('status.toneLabel')}
      </AppText>
      <View style={styles.grid}>
        {STATUS_TONE_KEYS.map((key) => {
          const selected = key === tone;
          const color: ThemeColor = STATUS_TONES[key].color;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={t(`status.tone.${key}` as MessageKey)}
              accessibilityState={{ selected }}
              onPress={() => setTone(key)}
              style={[
                styles.cell,
                {
                  backgroundColor: theme[STATUS_TONES[key].soft],
                  borderColor: selected ? theme[color] : theme.border,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: theme[color] }]} />
            </Pressable>
          );
        })}
      </View>

      <Button title={t('status.save')} onPress={onSave} loading={busy} />
      {current ? (
        <Button
          title={t('status.reset')}
          variant="secondary"
          onPress={() => void save(null)}
          disabled={busy}
        />
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  cell: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 22, height: 22, borderRadius: 11 },
});
