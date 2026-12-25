/**
 * One voice note from the first touch to sending or throwing away, without React or the native
 * recorder, so it can be tested. `use-voice-note.ts` connects it to `expo-audio`.
 *
 * The finger is faster than the microphone: it can lift, slide away or press again while the
 * recorder is still getting ready. Every native call therefore runs in one queue, and every
 * recording has a number; work whose number is no longer current undoes itself.
 */
import { dragDecision, reachedLimit, releaseDecision } from './hold-gesture';
import { loudness, toBars, type LocalVoice } from './logic';

export type VoicePhase =
  | 'idle'
  /** The finger is down. */
  | 'holding'
  /** Recording with the finger off: locked by sliding up, or started by a screen reader. */
  | 'locked'
  | 'paused'
  /** Being closed and measured. */
  | 'finishing'
  /** Closed and waiting: listen, then send or delete. */
  | 'review';

export type VoiceHint = 'holdToRecord' | 'tooShort' | 'allowed' | 'limit';
export type VoiceProblem = 'denied' | 'record' | 'tooLarge';

export type VoiceState = {
  phase: VoicePhase;
  /** The microphone is really recording (or paused on a real recording). */
  ready: boolean;
  elapsedMs: number;
  /** Every loudness sample of this recording, 0 to 100, oldest first. */
  levels: number[];
  /** What can be listened to: while `paused`, and the closed file in `review`. */
  voice: LocalVoice | null;
  hint: VoiceHint | null;
  problem: VoiceProblem | null;
};

export type VoiceDeps = {
  permission: { get: () => Promise<boolean>; request: () => Promise<boolean> };
  recorder: {
    prepare: () => Promise<void>;
    /** Starts, or goes on after a pause. */
    record: () => void;
    pause: () => void;
    stop: () => Promise<void>;
    status: () => { durationMs: number; bytes: number; db: number; uri: string | null };
  };
  /** Turns the phone's recording mode on and off. */
  audioMode: (recording: boolean) => Promise<void>;
  size: (uri: string) => Promise<number>;
  discard: (uri: string) => void;
  send: (voice: LocalVoice) => void;
  feel: (moment: 'start' | 'lock' | 'cancel' | 'send' | 'limit') => void;
  now: () => number;
};

export type VoiceLimits = { minMs: number; maxMs: number; maxBytes: number };

/** How often the recorder is read while recording; one bar for each reading. */
export const TICK_MS = 100;

const IDLE: VoiceState = {
  phase: 'idle',
  ready: false,
  elapsedMs: 0,
  levels: [],
  voice: null,
  hint: null,
  problem: null,
};

export function createVoiceNote(deps: VoiceDeps, limits: VoiceLimits) {
  let state = IDLE;
  const listeners = new Set<() => void>();
  let take = 0;
  let pressedAt = 0;
  /** The permission question is open, so the finger is no longer on the button. */
  let asking = false;
  let released = false;
  let file: string | null = null;
  let queue: Promise<void> = Promise.resolve();

  function set(next: Partial<VoiceState>) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  }

  function reset(next: Partial<VoiceState> = {}) {
    state = IDLE;
    set(next);
  }

  function run(work: () => Promise<void>) {
    queue = queue.then(work).catch(() => {
      reset({ problem: 'record' });
    });
    return queue;
  }

  async function close() {
    try {
      await deps.recorder.stop();
    } finally {
      await deps.audioMode(false);
    }
  }

  function drop(uri: string | null) {
    if (uri) deps.discard(uri);
    if (file === uri) file = null;
  }

  function begin(phase: 'holding' | 'locked') {
    if (state.phase !== 'idle') return queue;
    const id = ++take;
    pressedAt = deps.now();
    released = false;
    reset({ phase });
    return run(async () => {
      if (id !== take) return;
      if (!(await deps.permission.get())) {
        asking = true;
        let granted = false;
        try {
          granted = await deps.permission.request();
        } finally {
          asking = false;
        }
        if (id !== take) return;
        if (!granted) return reset({ problem: 'denied' });
        // The question took the finger off the button: they press again.
        if (released) return reset({ hint: 'allowed' });
      }
      if (id !== take) return;
      await deps.audioMode(true);
      await deps.recorder.prepare();
      file = deps.recorder.status().uri;
      if (id !== take) {
        const uri = file;
        await close();
        drop(uri);
        return;
      }
      deps.recorder.record();
      set({ ready: true });
      deps.feel('start');
    });
  }

  /** Stops the current recording and throws its file away. */
  function abandon(next: Partial<VoiceState>) {
    const recording = state.ready;
    take++;
    reset(next);
    if (!recording) return queue;
    return run(async () => {
      const uri = file;
      await close();
      drop(uri);
    });
  }

  function finish(then: 'send' | 'review', hint: VoiceHint | null = null) {
    set({ phase: 'finishing', hint });
    const id = take;
    return run(async () => {
      if (id !== take) return;
      const { durationMs: raw, uri } = deps.recorder.status();
      const durationMs = Math.min(Math.round(raw), limits.maxMs);
      await close();
      if (!uri) throw new Error('no file');
      if (id !== take) return drop(uri);
      if (durationMs < limits.minMs) {
        drop(uri);
        return reset({ hint: 'tooShort' });
      }
      if ((await deps.size(uri)) > limits.maxBytes) {
        drop(uri);
        return reset({ problem: 'tooLarge' });
      }
      if (id !== take) return drop(uri);
      const voice = { uri, durationMs, waveform: toBars(state.levels) };
      if (then === 'review') return set({ phase: 'review', voice, elapsedMs: durationMs, hint });
      file = null;
      reset();
      deps.send(voice);
      deps.feel('send');
    });
  }

  /**
   * Pauses with the file still open, so it can go on later. It is ADTS (see `use-voice-note.ts`),
   * which plays without being closed, so it can also be heard now.
   */
  function hold() {
    const { durationMs, uri } = deps.recorder.status();
    const ms = Math.min(Math.round(durationMs), limits.maxMs);
    const voice = uri ? { uri, durationMs: ms, waveform: toBars(state.levels) } : null;
    set({ phase: 'paused', elapsedMs: ms, voice });
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** The finger went down on the mic. */
    press: () => begin('holding'),
    /** A screen reader's tap: record with no finger to hold. */
    startLocked: () => begin('locked'),

    /** The finger moved; `dx` and `dy` are from where it went down. */
    drag(dx: number, dy: number) {
      if (state.phase !== 'holding') return;
      const decision = dragDecision(dx, dy);
      if (decision === 'cancel') {
        deps.feel('cancel');
        void abandon({});
      } else if (decision === 'lock') {
        deps.feel('lock');
        set({ phase: 'locked' });
      }
    },

    /** The finger lifted. After locking it means nothing. */
    release() {
      if (state.phase !== 'holding') return queue;
      released = true;
      // The permission task finishes the story.
      if (asking) {
        reset();
        return queue;
      }
      const recordedMs = state.ready ? deps.recorder.status().durationMs : null;
      const decision = releaseDecision(deps.now() - pressedAt, recordedMs, limits.minMs);
      if (decision === 'send') return finish('send');
      return abandon({ hint: decision === 'tap' ? 'holdToRecord' : 'tooShort' });
    },

    /**
     * The system took the touch away (a notification shade, a call). Nothing was decided, so a
     * running recording is locked rather than sent.
     */
    lostTouch() {
      if (state.phase !== 'holding') return queue;
      if (!state.ready) return this.release();
      set({ phase: 'locked' });
      return queue;
    },

    /** Delete, in any state that has something to delete. */
    remove() {
      if (state.phase === 'idle' || state.phase === 'finishing') return queue;
      deps.feel('cancel');
      if (state.phase === 'review') {
        drop(state.voice?.uri ?? null);
        reset();
        return queue;
      }
      return abandon({});
    },

    pause() {
      if (state.phase !== 'locked' || !state.ready) return;
      deps.recorder.pause();
      hold();
    },

    resume() {
      if (state.phase !== 'paused') return;
      deps.recorder.record();
      set({ phase: 'locked', voice: null });
    },

    send() {
      if (state.phase === 'review' && state.voice) {
        const { voice } = state;
        file = null;
        reset();
        deps.send(voice);
        deps.feel('send');
        return queue;
      }
      if ((state.phase === 'locked' || state.phase === 'paused') && state.ready) {
        return finish('send');
      }
      return queue;
    },

    /**
     * The app went away, or came back: a home press, another app, a phone call. A recording is
     * paused and kept, never sent. Also run on the way back, because `expo-audio` starts again by
     * itself a recording the system paused.
     */
    interrupted() {
      // The permission question also takes the app away.
      if (asking) return queue;
      if (!state.ready) return state.phase === 'idle' ? queue : abandon({});
      if (state.phase === 'holding' || state.phase === 'locked' || state.phase === 'paused') {
        try {
          deps.recorder.pause();
        } catch {
          // Already paused by the system.
        }
        hold();
      }
      return queue;
    },

    /** Reads the recorder; called several times a second while recording. */
    tick() {
      if (!state.ready || (state.phase !== 'holding' && state.phase !== 'locked')) return queue;
      const { durationMs, bytes, db } = deps.recorder.status();
      const level = loudness(db);
      set({
        elapsedMs: Math.min(durationMs, limits.maxMs),
        levels: [...state.levels, level],
      });
      if (!reachedLimit(durationMs, bytes, limits)) return queue;
      deps.feel('limit');
      // Never sent without being asked, even if the finger is still down.
      return finish('review', 'limit');
    },

    dismiss() {
      if (state.hint || state.problem) set({ hint: null, problem: null });
    },

    /** The screen is gone. The recorder is released by its owner; only the file is left. */
    dispose() {
      take++;
      drop(file);
      state = IDLE;
    },
  };
}

export type VoiceNote = ReturnType<typeof createVoiceNote>;
