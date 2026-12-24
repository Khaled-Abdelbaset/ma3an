import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, type ViewInstance } from 'react-native';

import { t } from '@/i18n';
import { haptic } from '@/lib/motion';

import type { Message } from '../types';

/** Where the selected message sits in the visible chat. */
export type Spot = { id: string; top: number; height: number; area: number };

/**
 * The one selected message of the chat (MA3-322), and where it is on screen. A long press selects,
 * the back button and leaving the screen end it.
 */
export function useSelection(messages: Message[]) {
  const [picked, setPicked] = useState<{ id: string; at: number } | null>(null);
  // A message unsent stays selectable; one hidden or gone ends the selection by itself.
  const message = picked ? messages.find((m) => m.id === picked.id) : undefined;
  const id = message?.id ?? null;

  const select = useCallback((messageId: string) => {
    haptic.tap();
    setPicked({ id: messageId, at: Date.now() });
    AccessibilityInfo.announceForAccessibility(t('room.selected'));
  }, []);
  const clear = useCallback(() => setPicked(null), []);

  useEffect(() => {
    if (!id) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      clear();
      return true;
    });
    return () => sub.remove();
  }, [id, clear]);
  useFocusEffect(useCallback(() => clear, [clear]));

  /** The visible chat, between the header and the composer. */
  const areaRef = useRef<ViewInstance>(null);
  /** The selected message's row. */
  const rowRef = useRef<ViewInstance>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const hide = useCallback(() => setSpot(null), []);
  const measure = useCallback(() => {
    if (!id) return;
    // After the next frame, when the new layout is on screen.
    requestAnimationFrame(() => {
      areaRef.current?.measureInWindow((_x, areaTop, _w, area) => {
        rowRef.current?.measureInWindow((_rx, rowTop, _rw, height) => {
          setSpot({ id, top: rowTop - areaTop, height, area });
        });
      });
    });
  }, [id]);
  useEffect(measure, [measure]);

  const selection = {
    /** The selected message, or undefined. */
    message,
    /** When it was selected: what is offered does not change under the finger. */
    at: picked?.at ?? 0,
    select,
    clear,
    spot: spot && spot.id === id ? spot : null,
    measure,
    hide,
  };
  // Apart from the rest: a ref is for React to fill, not to read while drawing.
  return { selection, areaRef, rowRef };
}
