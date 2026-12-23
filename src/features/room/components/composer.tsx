import { useState } from 'react';
import { I18nManager, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing, typeStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLanguage, useTranslation } from '@/i18n';
import { numberLineRow } from '@/lib/direction';

import { MESSAGE_MAX } from '../logic';

type Props = {
  onSend: (text: string) => void;
  disabled?: boolean;
  stickersOpen: boolean;
  onToggleStickers: () => void;
  /** Typing closes the sticker panel. */
  onFocus: () => void;
};

/**
 * The text box and the send button. The button stays on the physical right in both languages
 * (`numberLineRow`), under the right thumb, because it is the most tapped control of the screen
 * (docs/DESIGN.md section 9.4). The keyboard stays open after sending.
 */
export function Composer({
  onSend,
  disabled = false,
  stickersOpen,
  onToggleStickers,
  onFocus,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const empty = text.trim() === '';
  const off = disabled || empty;

  function submit() {
    if (off) return;
    onSend(text);
    setText('');
  }

  return (
    <View style={[styles.row, { flexDirection: numberLineRow(I18nManager.isRTL) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('sticker.open')}
        accessibilityState={{ disabled, expanded: stickersOpen }}
        disabled={disabled}
        onPress={onToggleStickers}
        style={[styles.send, disabled && styles.off]}
      >
        <Icon
          name={stickersOpen ? 'keyboard-outline' : 'sticker-emoji'}
          size={24}
          color="textSecondary"
        />
      </Pressable>
      <TextInput
        onFocus={onFocus}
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
  );
}

const styles = StyleSheet.create({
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
