import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { FlatList } from 'react-native';

import type { ThreadItem } from '../logic';
import type { Message } from '../types';
import type { JumpResult } from './jump';

/** How long the message stays marked. */
const FLASH_MS = 1800;
/** Rows far from the screen are not measured yet, so a scroll may take a few tries. */
const TRIES = 8;
const RETRY_MS = 80;

export type JumpProblem = Exclude<JumpResult, 'found'>;

/**
 * Tapping a quote (MA3-322): load back to the original, scroll it to the middle of the chat and
 * mark it for a moment. `problem` says why it could not.
 */
export function useJump({
  list,
  thread,
  reach,
}: {
  list: RefObject<FlatList<ThreadItem> | null>;
  thread: ThreadItem[];
  reach: (id: string, target: Message | undefined) => Promise<JumpResult>;
}) {
  const [wanted, setWanted] = useState<{ id: string; at: number } | null>(null);
  const [flashed, setFlashed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<JumpProblem | null>(null);
  /** Only the latest tap wins. */
  const latest = useRef(0);
  const tries = useRef(0);
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The jump already scrolled to, so a new message does not pull the list back. */
  const done = useRef(0);
  /** Where on the screen the row being scrolled to goes: 0.5 is the middle, 1 the top. */
  const position = useRef(0.5);

  const jumpTo = useCallback(
    async (id: string, target: Message | undefined) => {
      const at = ++latest.current;
      setBusy(true);
      setProblem(null);
      const result = await reach(id, target);
      if (at !== latest.current) return;
      setBusy(false);
      if (result !== 'found') return setProblem(result);
      setFlashed(id);
      setWanted({ id, at });
    },
    [reach],
  );

  useEffect(() => {
    if (!wanted || done.current === wanted.at) return;
    const index = thread.findIndex((item) => item.type === 'message' && item.id === wanted.id);
    // The page holding it may not be drawn yet: this runs again when the thread changes.
    if (index < 0) return;
    done.current = wanted.at;
    tries.current = TRIES;
    position.current = 0.5;
    list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
  }, [wanted, thread, list]);

  /** Puts a row already loaded at the top of the screen, at once (the unread line). */
  const openAt = useCallback(
    (index: number) => {
      tries.current = TRIES;
      position.current = 1;
      list.current?.scrollToIndex({ index, viewPosition: 1, animated: false });
    },
    [list],
  );

  useEffect(() => {
    if (!flashed) return;
    const timer = setTimeout(() => setFlashed(null), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flashed, wanted]);

  useEffect(
    () => () => {
      latest.current += 1;
      clearTimeout(retry.current);
    },
    [],
  );

  /** For the list: go near the row first, so it gets measured, then try again. */
  const onScrollToIndexFailed = useCallback(
    ({ index, averageItemLength }: { index: number; averageItemLength: number }) => {
      if (tries.current <= 0) return;
      tries.current -= 1;
      list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
      clearTimeout(retry.current);
      retry.current = setTimeout(
        () =>
          list.current?.scrollToIndex({
            index,
            viewPosition: position.current,
            animated: false,
          }),
        RETRY_MS,
      );
    },
    [list],
  );

  const clearProblem = useCallback(() => setProblem(null), []);
  return { jumpTo, openAt, flashed, busy, problem, clearProblem, onScrollToIndexFailed };
}
