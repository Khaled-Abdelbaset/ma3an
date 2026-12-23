import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { findNodeHandle, type TextInput } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useTranslation } from '@/i18n';

import { StickerMaker } from '../../../../modules/sticker-maker';
import { sendKeyboardSticker } from './keyboard';
import { StickerSpace } from './space-context';
import { useStickerHistory } from './use-sticker-history';

/** Null in a build without the native part: the keyboard then says images cannot go here. */
const native = StickerMaker?.acceptKeyboardImages ? StickerMaker : null;

/**
 * Lets the chat's text box take pictures from the keyboard. Give `inputRef` to the TextInput and
 * call `attach` once it is laid out: only then does its native view exist.
 */
export function useKeyboardStickers() {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const spaceId = useContext(StickerSpace);
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  const { t } = useTranslation();
  const { used } = useStickerHistory(userId);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // One after the other, so they arrive in the order they were tapped.
  const queue = useRef(Promise.resolve());

  const attach = useCallback(() => {
    const tag = findNodeHandle(inputRef.current);
    // A failure leaves the box as it was, taking text only.
    if (spaceId && tag) void native?.acceptKeyboardImages?.(tag).catch(() => {});
  }, [spaceId]);

  useEffect(() => {
    if (!spaceId || !userId) return;
    const sub = native?.addListener('onKeyboardImage', (image) => {
      if (image.target !== findNodeHandle(inputRef.current)) return;
      if (image.error !== undefined) {
        setError(t('sticker.err.keyboard'));
        return;
      }
      setError(null);
      setPending((n) => n + 1);
      queue.current = queue.current.then(async () => {
        const sent = await sendKeyboardSticker({ client, userId, spaceId }, image);
        if (sent.error === null) used(sent.itemId);
        else setError(sent.error);
        native?.discard(image.uri);
        setPending((n) => n - 1);
      });
    });
    return () => sub?.remove();
  }, [client, userId, spaceId, used, t]);

  return {
    inputRef,
    attach,
    busy: pending > 0,
    error,
    dismissError: useCallback(() => setError(null), []),
  };
}
