import { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Banner, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing, typeStyle } from '@/constants/theme';
import { SecretContext } from '@/features/secret/context';
import { useTheme } from '@/hooks/use-theme';
import { getLanguage, useTranslation } from '@/i18n';
import { numberLineRow } from '@/lib/direction';

import { MESSAGE_MAX } from '../logic';
import { onScheduled } from '../scheduled/saved';
import { useKeyboardStickers } from '../stickers/use-keyboard-stickers';

type Props = {
  onSend: (text: string) => void;
  disabled?: boolean;
  stickersOpen: boolean;
  onToggleStickers: () => void;
  /** Send later (MS7): opens with what is written so far. */
  onSchedule: (text: string) => void;
  /** Typing closes the sticker panel. */
  onFocus: () => void;
};

/**
 * The text box and the send button. The button stays on the physical right in both languages
 * (`numberLineRow`), under the right thumb, because it is the most tapped control of the screen
 * (docs/DESIGN.md section 9.4). The keyboard stays open after sending. Pictures sent by the
 * keyboard itself (stickers, Bitmoji) go out as stickers (MA3-249).
 */
export function Composer({
  onSend,
  disabled = false,
  stickersOpen,
  onToggleStickers,
  onFocus,
  onSchedule,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const secrets = useContext(SecretContext);
  const [text, setText] = useState('');
  // The words moved into a scheduled message: do not send them a second time by hand.
  useEffect(() => onScheduled(() => setText('')), []);
  const empty = text.trim() === '';
  const off = disabled || empty;
  const { inputRef, attach, busy, error: keyboardError, dismissError } = useKeyboardStickers();

  function submit() {
    if (off) return;
    dismissError();
    onSend(text);
    setText('');
  }

  return (
    <View style={styles.box}>
      {keyboardError ? <Banner tone="error" message={keyboardError} /> : null}
      <View style={[styles.row, { flexDirection: numberLineRow(I18nManager.isRTL) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('sticker.open')}
          accessibilityState={{ disabled, expanded: stickersOpen }}
          disabled={disabled}
          onPress={onToggleStickers}
          style={[styles.send, disabled && styles.off]}
        >
          {busy ? (
            <ActivityIndicator color={theme.primary} accessibilityLabel={t('sticker.adding')} />
          ) : (
            <Icon
              name={stickersOpen ? 'keyboard-outline' : 'sticker-emoji'}
              size={24}
              color="textSecondary"
            />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('later.open')}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => onSchedule(text.trim())}
          style={[styles.send, disabled && styles.off]}
        >
          <Icon name="clock-plus-outline" size={24} color="textSecondary" />
        </Pressable>
        {/* Only on an empty box: a fourth button would squeeze the words being typed. */}
        {secrets && empty ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('secret.write')}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={secrets.compose}
            style={[styles.send, disabled && styles.off]}
          >
            <Icon name="email-seal-outline" size={24} color="textSecondary" />
          </Pressable>
        ) : null}
        <TextInput
          ref={inputRef}
          onLayout={attach}
          onFocus={() => {
            attach();
            onFocus();
          }}
          value={text}
          onChangeText={setText}
          multiline
          editable={!disabled}
          maxLength={MESSAGE_MAX}
          placeholder={t('room.inputPlaceholder')}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={t('room.inputLabel')}
          maxFontSizeMultiplier={1.6}
          style={[
            typeStyle('body', getLanguage()),
            styles.input,
            { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('room.send')}
          accessibilityState={{ disabled: off }}
          disabled={off}
          onPress={submit}
          style={[styles.send, { backgroundColor: theme.primary }, off && styles.off]}
        >
          <Icon name="send" size={22} color={theme.onPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  row: { alignItems: 'flex-end', gap: Spacing.two },
  input: {
    flex: 1,
    minHeight: MinTarget,
    maxHeight: 120,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.xl,
  },
  send: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.4 },
});
