import { createVoiceNote } from './voice-note';

/** A microphone that records as long as the test's clock says. */
function setup({ granted = true, answer = true } = {}) {
  let clock = 0;
  let recorded = 0;
  let recordingSince: number | null = null;
  let allowed = granted;
  let takes = 0;
  const calls: string[] = [];
  const duration = () => recorded + (recordingSince === null ? 0 : clock - recordingSince);
  const hold = () => {
    recorded = duration();
    recordingSince = null;
  };
  const sent = jest.fn();
  const discarded = jest.fn();
  const note = createVoiceNote(
    {
      permission: {
        get: async () => allowed,
        request: async () => (allowed = answer),
      },
      recorder: {
        prepare: async () => {
          calls.push('prepare');
          takes++;
          recorded = 0;
          recordingSince = null;
        },
        record: () => {
          calls.push('record');
          recordingSince = clock;
        },
        pause: () => {
          calls.push('pause');
          hold();
        },
        stop: async () => {
          calls.push('stop');
          hold();
        },
        status: () => ({ durationMs: duration(), bytes: 0, db: -30, uri: `file:${takes}` }),
      },
      audioMode: async () => {},
      size: async () => 1000,
      discard: discarded,
      send: sent,
      feel: () => {},
      now: () => clock,
    },
    { minMs: 1000, maxMs: 120_000, maxBytes: 700 * 1024 },
  );
  /** Lets the queued native work finish. */
  const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
  return {
    note,
    calls,
    sent,
    discarded,
    settle,
    wait: (ms: number) => {
      clock += ms;
    },
    async hold() {
      void note.press();
      await settle();
    },
  };
}

describe('press and hold', () => {
  it('records at once and sends on release', async () => {
    const t = setup();
    await t.hold();
    expect(t.note.getState()).toMatchObject({ phase: 'holding', ready: true });
    t.wait(3000);
    await t.note.release();
    expect(t.sent).toHaveBeenCalledWith(
      expect.objectContaining({ uri: 'file:1', durationMs: 3000 }),
    );
    expect(t.note.getState().phase).toBe('idle');
    expect(t.discarded).not.toHaveBeenCalled();
  });

  it('explains holding after a tap', async () => {
    const t = setup();
    await t.hold();
    t.wait(100);
    await t.note.release();
    expect(t.note.getState()).toMatchObject({ phase: 'idle', hint: 'holdToRecord' });
    expect(t.sent).not.toHaveBeenCalled();
    expect(t.discarded).toHaveBeenCalledWith('file:1');
  });

  it('discards a very short recording with a hint', async () => {
    const t = setup();
    await t.hold();
    t.wait(600);
    await t.note.release();
    expect(t.note.getState()).toMatchObject({ phase: 'idle', hint: 'tooShort' });
    expect(t.sent).not.toHaveBeenCalled();
  });

  it('never starts when the finger lifts before the microphone is ready', async () => {
    const t = setup();
    void t.note.press();
    await t.note.release();
    await t.settle();
    expect(t.calls).not.toContain('record');
    expect(t.note.getState().phase).toBe('idle');
  });

  it('can record again right after a tap', async () => {
    const t = setup();
    void t.note.press();
    void t.note.release();
    await t.hold();
    t.wait(2000);
    await t.note.release();
    expect(t.sent).toHaveBeenCalledTimes(1);
  });

  it('throws the recording away when slid to the start', async () => {
    const t = setup();
    await t.hold();
    t.wait(5000);
    t.note.drag(-200, 0);
    await t.note.release();
    await t.settle();
    expect(t.note.getState().phase).toBe('idle');
    expect(t.sent).not.toHaveBeenCalled();
    expect(t.discarded).toHaveBeenCalledWith('file:1');
  });

  it('keeps recording after sliding up, whatever the finger does next', async () => {
    const t = setup();
    await t.hold();
    t.note.drag(0, -100);
    await t.note.release();
    t.note.drag(-200, 0);
    expect(t.note.getState().phase).toBe('locked');
    t.wait(2000);
    await t.note.send();
    expect(t.sent).toHaveBeenCalledTimes(1);
  });

  it('locks, and does not send, when the system takes the touch', async () => {
    const t = setup();
    await t.hold();
    t.wait(2000);
    await t.note.lostTouch();
    expect(t.note.getState().phase).toBe('locked');
    expect(t.sent).not.toHaveBeenCalled();
  });
});

describe('the microphone question', () => {
  it('does not record for a finger that left to answer it', async () => {
    const t = setup({ granted: false });
    void t.note.press();
    await Promise.resolve();
    await Promise.resolve();
    void t.note.release();
    await t.settle();
    expect(t.calls).not.toContain('record');
    expect(t.note.getState()).toMatchObject({ phase: 'idle', hint: 'allowed' });
  });

  it('says so when refused', async () => {
    const t = setup({ granted: false, answer: false });
    await t.hold();
    expect(t.note.getState()).toMatchObject({ phase: 'idle', problem: 'denied' });
  });
});

describe('a locked recording', () => {
  it('starts with a tap for a screen reader', async () => {
    const t = setup();
    void t.note.startLocked();
    await t.settle();
    expect(t.note.getState()).toMatchObject({ phase: 'locked', ready: true });
  });

  it('pauses, goes on, and counts only the recorded time', async () => {
    const t = setup();
    void t.note.startLocked();
    await t.settle();
    t.wait(2000);
    t.note.pause();
    t.wait(10_000);
    t.note.resume();
    t.wait(1000);
    await t.note.send();
    expect(t.sent).toHaveBeenCalledWith(expect.objectContaining({ durationMs: 3000 }));
  });

  it('can be heard while paused, and then go on as the same recording', async () => {
    const t = setup();
    void t.note.startLocked();
    await t.settle();
    t.wait(2000);
    await t.note.tick();
    t.note.pause();
    expect(t.note.getState()).toMatchObject({
      phase: 'paused',
      voice: { uri: 'file:1', durationMs: 2000 },
    });
    // Listening does not touch the recorder: the file stays open.
    expect(t.calls).not.toContain('stop');
    t.note.resume();
    expect(t.note.getState()).toMatchObject({ phase: 'locked', voice: null });
    t.wait(1000);
    await t.note.tick();
    await t.note.send();
    expect(t.sent).toHaveBeenCalledTimes(1);
    expect(t.sent).toHaveBeenCalledWith(
      expect.objectContaining({ uri: 'file:1', durationMs: 3000 }),
    );
    expect(t.calls.filter((call) => call === 'prepare')).toHaveLength(1);
    expect(t.discarded).not.toHaveBeenCalled();
  });

  it('keeps every reading, for the waveform', async () => {
    const t = setup();
    void t.note.startLocked();
    await t.settle();
    for (let i = 0; i < 100; i++) await t.note.tick();
    expect(t.note.getState().levels).toHaveLength(100);
  });

  it('deletes a paused recording and its file', async () => {
    const t = setup();
    void t.note.startLocked();
    await t.settle();
    t.wait(2000);
    t.note.pause();
    await t.note.remove();
    await t.settle();
    expect(t.note.getState()).toMatchObject({ phase: 'idle', voice: null });
    expect(t.calls).toContain('stop');
    expect(t.discarded).toHaveBeenCalledWith('file:1');
  });

  it('can be deleted', async () => {
    const t = setup();
    void t.note.startLocked();
    await t.settle();
    await t.note.remove();
    await t.settle();
    expect(t.note.getState().phase).toBe('idle');
    expect(t.discarded).toHaveBeenCalledWith('file:1');
  });

  it('pauses and keeps when the app goes away, and stays paused on return', async () => {
    const t = setup();
    await t.hold();
    t.wait(2000);
    await t.note.interrupted();
    await t.note.interrupted();
    expect(t.note.getState().phase).toBe('paused');
    expect(t.sent).not.toHaveBeenCalled();
    expect(t.discarded).not.toHaveBeenCalled();
  });

  it('stops at two minutes without sending', async () => {
    const t = setup();
    await t.hold();
    t.wait(121_000);
    await t.note.tick();
    expect(t.note.getState()).toMatchObject({ phase: 'review', hint: 'limit' });
    expect(t.note.getState().voice?.durationMs).toBe(120_000);
    await t.note.release();
    expect(t.sent).not.toHaveBeenCalled();
  });

  it('removes its file when the screen goes away', async () => {
    const t = setup();
    void t.note.startLocked();
    await t.settle();
    t.note.dispose();
    expect(t.discarded).toHaveBeenCalledWith('file:1');
  });
});
