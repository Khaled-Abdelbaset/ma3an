import { createSound, type AudioModule, type AudioPlayerLike } from './sound';

jest.mock('./settings', () => ({ getMotionPreferences: () => ({ haptics: true, sounds: true }) }));

const entry = { kind: 'sound' as const, file: 'pop.mp3', source: 7 };

function setup(enabled = true, mod: AudioModule | null = null) {
  const player: AudioPlayerLike = {
    play: jest.fn(),
    seekTo: jest.fn(async () => {}),
    remove: jest.fn(),
  };
  const audio: AudioModule = mod ?? { createAudioPlayer: jest.fn(() => player) };
  const facade = createSound({
    loadModule: () => audio,
    getSound: (name) => (name === 'pop' ? entry : undefined),
    isEnabled: () => enabled,
  });
  return { facade, audio, player };
}

describe('sound facade', () => {
  it('stays silent while sounds are off and never even loads the module', () => {
    const loadModule = jest.fn();
    const f = createSound({ loadModule, getSound: () => entry, isEnabled: () => false });
    f.play('pop');
    expect(loadModule).not.toHaveBeenCalled();
  });

  it('plays a registered sound and reuses its player, rewinding each time', () => {
    const { facade, audio, player } = setup();
    facade.play('pop');
    facade.play('pop');
    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(7);
    expect(player.seekTo).toHaveBeenCalledTimes(2);
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  it('ignores unknown sounds', () => {
    const { facade, audio } = setup();
    facade.play('missing');
    expect(audio.createAudioPlayer).not.toHaveBeenCalled();
  });

  it('does nothing when the module is missing or fails', () => {
    const missing = createSound({
      loadModule: () => null,
      getSound: () => entry,
      isEnabled: () => true,
    });
    expect(() => missing.play('pop')).not.toThrow();
    const broken = createSound({
      loadModule: () => {
        throw new Error('no module');
      },
      getSound: () => entry,
      isEnabled: () => true,
    });
    expect(() => broken.play('pop')).not.toThrow();
  });

  it('releases cached players', () => {
    const { facade, player } = setup();
    facade.play('pop');
    facade.release();
    expect(player.remove).toHaveBeenCalledTimes(1);
  });
});
