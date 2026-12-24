import type { Message } from '../types';

/** What tapping a quote leads to. `gone`: not deleted, but no longer part of the chat. */
export type JumpResult = 'found' | 'deleted' | 'gone' | 'failed';

/** A refresh under way can answer in place of the older page, so one empty step is not an end. */
const EMPTY_STEPS = 3;

/** The loaded history after one more step, and whether there is anything older still. */
export type Loaded = { messages: Message[]; hasMore: boolean; failed: boolean };

/**
 * Finds the quoted message, loading older pages until it shows up. `target` is the quoted row
 * when it is already known: an unsent one needs no loading at all.
 */
export async function findOriginal({
  id,
  target,
  hidden,
  current,
  older,
}: {
  id: string;
  target: Message | undefined;
  /** What I deleted for me. */
  hidden: readonly string[];
  current: Loaded;
  older: () => Promise<Loaded>;
}): Promise<JumpResult> {
  if (hidden.includes(id) || target?.deleted_at) return 'deleted';
  let loaded = current;
  let empty = 0;
  for (;;) {
    const found = loaded.messages.find((m) => m.id === id);
    if (found) return found.deleted_at ? 'deleted' : 'found';
    if (loaded.failed) return 'failed';
    const oldest = loaded.messages[loaded.messages.length - 1];
    // Already past the moment it was written: more pages cannot hold it.
    const passed = !!target && !!oldest && oldest.created_at < target.created_at;
    if (passed || !loaded.hasMore) return 'gone';
    const next = await older();
    empty = next.messages.length > loaded.messages.length || !next.hasMore ? 0 : empty + 1;
    if (empty >= EMPTY_STEPS) return 'failed';
    loaded = next;
  }
}
