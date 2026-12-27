import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import {
  ActivityIndicator,
  Animated,
  I18nManager,
  Keyboard,
  PanResponder,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Banner, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing, elevation, typeStyle } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useScreenReader } from '@/hooks/use-screen-reader';
import { useTheme } from '@/hooks/use-theme';
import { getLanguage, useTranslation } from '@/i18n';
import { numberLineRow } from '@/lib/direction';
import { usePressScale } from '@/lib/motion';

import { deleteBack, insertEmoji, type Typed } from '../emoji-input';
import { MESSAGE_MAX } from '../logic';
import { HoldingStrip, LockedBar, LockPill, VoiceNotice } from '../media/components/voice-bar';
import type { LocalVoice } from '../media/logic';
import { useVoiceNote } from '../media/use-voice-note';
import { useKeyboardStickers } from '../stickers/use-keyboard-stickers';
import { GrowIn } from './smooth';

/** What the emoji tab types with. */
export type ComposerHandle = {
  insert: (emoji: string) => void;
  backspace: () => void;
};

type Props = {
  ref?: Ref<ComposerHandle>;
  onSend: (text: string) => void;
  /** Words are being written (SM6). */
  onType?: () => void;
  /** A voice note is being recorded, or no longer (V7-6). */
  onRecording?: (on: boolean) => void;
  disabled?: boolean;
  stickersOpen: boolean;
  onOpenStickers: () => void;
  /** A photo: take one or choose one. */
  onCamera: () => void;
  /** A voice note, recorded on the bar itself. */
  onVoice: (voice: LocalVoice) => void;
  /** Goes up each time a reply is started: the keyboard opens (MA3-322). */
  focusAsk?: number;
  /** Typing closes the sticker panel. */
  onFocus: () => void;
};

/**
 * The message bar: one rounded box with stickers, the words and the camera, and beside it a round
 * button that records a voice note while the box is empty and sends once there are words. Holding
 * it records and letting go sends; sliding left throws the recording away, sliding up locks it
 * (`media/voice-note.ts`). With a screen reader a tap starts a locked recording. The
 * button stays on the physical right in both languages (`numberLineRow`), under the right thumb, because it is the most tapped control of the screen
 * (docs/DESIGN.md section 9.4). The keyboard stays open after sending. Pictures sent by the
 * keyboard itself (stickers, Bitmoji) go out as stickers (MA3-249).
 */
export function Composer({
  ref,
  onSend,
  onType,
  onRecording,
  disabled = false,
  stickersOpen,
  onOpenStickers,
  onFocus,
  focusAsk = 0,
  onCamera,
  onVoice,
}: Props) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const empty = text.trim() === '';
  const { state: voice, note } = useVoiceNote(onVoice);
  const screenReader = useScreenReader();
  // The mic swells under the finger.
  const { style: swell, onPressIn: swellUp, onPressOut: settle } = usePressScale(1.35);
  const holding = voice.phase === 'holding';
  const recording = voice.ready && (holding || voice.phase === 'locked');
  useEffect(() => {
    if (!recording) return;
    onRecording?.(true);
    return () => onRecording?.(false);
  }, [recording, onRecording]);
  // Anything past the finger: the buttons take the place of the bar.
  const locked = voice.phase !== 'idle' && !holding;
  const mic = empty || voice.phase !== 'idle';
  const off = disabled || (!mic && empty);
  const [drag] = useState(() => new Animated.ValueXY());
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // The list and the keyboard must not take the finger while it records.
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        drag.setValue({ x: 0, y: 0 });
        void note.press();
      },
      onPanResponderMove: (_e, g) => {
        drag.setValue({ x: Math.min(0, g.dx), y: Math.min(0, g.dy) });
        note.drag(g.dx, g.dy);
      },
      onPanResponderRelease: (_e, g) => {
        // A quick slide can end before a move says it got there.
        note.drag(g.dx, g.dy);
        void note.release();
      },
      onPanResponderTerminate: () => void note.lostTouch(),
    }),
  );
  const { inputRef, attach, busy, error: keyboardError, dismissError } = useKeyboardStickers();

  /** Puts the cursor in the field and brings the keyboard up. */
  const openKeyboard = useCallback(() => {
    const input = inputRef.current;
    // Still focused after the keyboard was closed: focusing again would do nothing.
    if (input?.isFocused() && !Keyboard.isVisible()) input.blur();
    const frame = requestAnimationFrame(() => input?.focus());
    return () => cancelAnimationFrame(frame);
  }, [inputRef]);

  useEffect(() => {
    if (focusAsk === 0) return;
    return openKeyboard();
  }, [focusAsk, openKeyboard]);

  useEffect(() => {
    if (holding) swellUp();
    else settle();
  }, [holding, swellUp, settle]);

  /** Where the cursor is, for the emoji tab: it types without the field having the focus. */
  const selection = useRef({ start: 0, end: 0 });
  function typed({ text: next, cursor }: Typed) {
    selection.current = { start: cursor, end: cursor };
    setText(next);
    // After the new words are in the field.
    requestAnimationFrame(() => inputRef.current?.setSelection(cursor, cursor));
  }
  useImperativeHandle(ref, () => ({
    insert: (emoji) => {
      const next = insertEmoji(text, selection.current, emoji, MESSAGE_MAX);
      if (!next) return;
      typed(next);
      onType?.();
    },
    backspace: () => typed(deleteBack(text, selection.current)),
  }));

  function submit() {
    if (disabled || empty) return;
    dismissError();
    onSend(text);
    setText('');
  }

  return (
    <View style={styles.box}>
      {keyboardError ? <Banner tone="error" message={keyboardError} /> : null}
      <VoiceNotice state={voice} />
      {locked ? (
        <GrowIn from={MinTarget}>
          <LockedBar
            state={voice}
            onDelete={() => void note.remove()}
            onPause={() => note.pause()}
            onResume={() => note.resume()}
            onSend={() => void note.send()}
          />
        </GrowIn>
      ) : null}
      {/* Kept mounted while locked, so the box keeps what belongs to it. */}
      <View
        style={[
          styles.row,
          { flexDirection: numberLineRow(I18nManager.isRTL) },
          locked && styles.gone,
        ]}
      >
        <View
          style={[
            styles.bar,
            {
              flexDirection: numberLineRow(I18nManager.isRTL),
              backgroundColor: theme.pill,
            },
            elevation('low', dark),
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(stickersOpen ? 'panel.keyboard' : 'sticker.open')}
            accessibilityState={{ disabled, expanded: stickersOpen }}
            disabled={disabled}
            // With the panel open this is the keyboard button: the keyboard takes its place.
            onPress={stickersOpen ? openKeyboard : onOpenStickers}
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
          <TextInput
            ref={inputRef}
            onLayout={attach}
            onFocus={() => {
              note.dismiss();
              attach();
              onFocus();
            }}
            value={text}
            onSelectionChange={(e) => (selection.current = e.nativeEvent.selection)}
            onChangeText={(next) => {
              setText(next);
              if (next.trim()) onType?.();
            }}
            multiline
            editable={!disabled}
            maxLength={MESSAGE_MAX}
            placeholder={t('room.inputPlaceholder')}
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel={t('room.inputLabel')}
            maxFontSizeMultiplier={1.6}
            style={[typeStyle('body', getLanguage()), styles.input, { color: theme.text }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('media.camera.open')}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onCamera}
            style={[styles.send, disabled && styles.off]}
          >
            <Icon name="camera-outline" size={24} color="textSecondary" />
          </Pressable>
          {holding ? <HoldingStrip elapsedMs={voice.elapsedMs} drag={drag} /> : null}
        </View>
        <View style={styles.micArea}>
          {holding ? <LockPill drag={drag} /> : null}
          {mic && !screenReader ? (
            <Animated.View
              {...(disabled ? {} : pan.panHandlers)}
              accessible
              accessibilityRole="button"
              accessibilityLabel={t('media.voice.mic')}
              accessibilityState={{ disabled }}
              style={[
                styles.send,
                { backgroundColor: theme.couple },
                disabled && styles.off,
                swell,
              ]}
            >
              <Icon name="microphone" size={22} color={theme.onPrimary} />
            </Animated.View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(mic ? 'media.voice.mic' : 'room.send')}
              accessibilityState={{ disabled: off }}
              disabled={off}
              onPress={mic ? () => void note.startLocked() : submit}
              style={[styles.send, { backgroundColor: theme.couple }, off && styles.off]}
            >
              <Icon name={mic ? 'microphone' : 'send'} size={22} color={theme.onPrimary} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  row: { alignItems: 'flex-end', gap: Spacing.two },
  // No outline: a soft pill that floats a little.
  bar: { flex: 1, alignItems: 'flex-end', borderRadius: Radius.xl + Spacing.one },
  input: {
    flex: 1,
    minHeight: MinTarget,
    maxHeight: 120,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.two,
  },
  send: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.4 },
  gone: { display: 'none' },
  micArea: { alignItems: 'center' },
});
