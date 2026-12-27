import { createVoiceControl, seekShare } from './voice-playback';

/**
 * Behaves as Android's player does: after the last sample it is silent but still means to play,
 * so a seek back starts it again unless it was paused.
 */
function fakePlayer() {
  let wants = false;
  let ended = false;
  return {
    currentTime: 0,
    get playing() {
      return wants && !ended;
    },
    play() {
      wants = true;
    },
    pause() {
      wants = false;
    },
    async seekTo(seconds: number) {
      this.currentTime = seconds;
      ended = false;
    },
    reachEnd(total: number) {
      this.currentTime = total;
      ended = true;
    },
  };
}

describe('voice playback', () => {
  it('stops at the end and goes back to the start', () => {
    const player = fakePlayer();
    const control = createVoiceControl(player);
    control.play(10);
    player.reachEnd(10);
    control.finished();
    expect(player.playing).toBe(false);
    expect(player.currentTime).toBe(0);
  });

  it('pauses the voice that was playing when another starts', () => {
    const first = fakePlayer();
    const second = fakePlayer();
    const a = createVoiceControl(first);
    const b = createVoiceControl(second);
    a.play(10);
    b.play(10);
    expect(first.playing).toBe(false);
    expect(second.playing).toBe(true);
    a.play(10);
    expect(second.playing).toBe(false);
    expect(first.playing).toBe(true);
  });

  it('keeps playing when the same voice is asked again', () => {
    const player = fakePlayer();
    const control = createVoiceControl(player);
    control.play(10);
    control.play(10);
    expect(player.playing).toBe(true);
  });

  it('never calls a player that has gone', () => {
    const gone = fakePlayer();
    const a = createVoiceControl(gone);
    a.play(10);
    a.release();
    const pause = jest.spyOn(gone, 'pause');
    createVoiceControl(fakePlayer()).play(10);
    expect(pause).not.toHaveBeenCalled();
  });

  it('jumps to the tapped point and plays from there, stopping any other', () => {
    const other = fakePlayer();
    const player = fakePlayer();
    createVoiceControl(other).play(10);
    createVoiceControl(player).jump(5);
    expect(player.currentTime).toBe(5);
    expect(player.playing).toBe(true);
    expect(other.playing).toBe(false);
  });

  it('reads a tap on the bars in both directions', () => {
    expect(seekShare(30, 120, false)).toBe(0.25);
    expect(seekShare(30, 120, true)).toBe(0.75);
    expect(seekShare(-5, 120, false)).toBe(0);
    expect(seekShare(120, 120, false)).toBe(0.98);
    expect(seekShare(10, 0, false)).toBe(0);
  });

  it('starts over a note left at its very end', () => {
    const player = fakePlayer();
    player.currentTime = 9.95;
    createVoiceControl(player).play(10);
    expect(player.currentTime).toBe(0);
  });
});
