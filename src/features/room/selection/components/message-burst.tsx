import { useEffect, useState, type RefObject } from 'react';
import { I18nManager, type ViewInstance } from 'react-native';

import type { Burst } from '@/features/reactions/logic';

import { burstOrigin, type Origin } from '../logic';
import { HeartBurst } from './heart-burst';

/** Frames to wait for the new chip to be laid out. */
const TRIES = 10;

/**
 * The burst of a reaction, starting at the chip under the message that was reacted to (V10-8). It
 * is drawn over the chat, not in the message's row, so that the rows above do not cover it.
 */
export function MessageBurst({
  burst,
  chipRef,
  areaRef,
  onDone,
}: {
  burst: Burst;
  chipRef: RefObject<ViewInstance | null>;
  areaRef: RefObject<ViewInstance | null>;
  onDone: () => void;
}) {
  const [at, setAt] = useState<Origin | null>(null);

  useEffect(() => {
    let frame = 0;
    let tries = 0;
    function measure() {
      areaRef.current?.measureInWindow((areaX, areaY, areaWidth) => {
        chipRef.current?.measureInWindow((x, y, width, height) => {
          if (height === 0 && ++tries < TRIES) {
            frame = requestAnimationFrame(measure);
            return;
          }
          setAt(
            burstOrigin(
              { x, y, width, height },
              { x: areaX, y: areaY, width: areaWidth },
              I18nManager.isRTL,
            ),
          );
        });
      });
    }
    // The chip arrives with the next frame.
    frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [areaRef, chipRef]);

  return at ? <HeartBurst emoji={burst.emoji} at={at} onDone={onDone} /> : null;
}
