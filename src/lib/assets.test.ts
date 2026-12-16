import { defineAssets, getAsset, lottiePlayback, type AssetRegistry } from './assets';

const registry: AssetRegistry = defineAssets({
  'check-mark': { kind: 'lottie', file: 'check-mark.json', source: 1 },
  'soft-pop': { kind: 'sound', file: 'soft-pop.mp3', source: 2 },
  heart: { kind: 'lottie', file: 'heart.json', source: 3, posterProgress: 0.5 },
});

describe('assets', () => {
  it('returns a registered asset of the right kind', () => {
    expect(getAsset(registry, 'lottie', 'check-mark').source).toBe(1);
  });

  it('throws for unknown names and wrong kinds', () => {
    expect(() => getAsset(registry, 'lottie', 'nope')).toThrow('Unknown lottie asset');
    expect(() => getAsset(registry, 'sticker', 'check-mark')).toThrow();
  });

  it('rejects names that are not kebab-case', () => {
    expect(() =>
      defineAssets({ CheckMark: { kind: 'lottie', file: 'a.json', source: 1 } }),
    ).toThrow('kebab-case');
  });

  it('rejects a poster progress outside 0..1', () => {
    expect(() =>
      defineAssets({ x: { kind: 'lottie', file: 'x.json', source: 1, posterProgress: 2 } }),
    ).toThrow('posterProgress');
  });

  it('plays once when motion is allowed', () => {
    expect(lottiePlayback(registry['check-mark'], false)).toEqual({ autoPlay: true, loop: false });
  });

  it('freezes on the poster frame with reduced motion (last frame by default)', () => {
    expect(lottiePlayback(registry['check-mark'], true)).toEqual({
      autoPlay: false,
      loop: false,
      progress: 1,
    });
    expect(lottiePlayback(registry.heart, true).progress).toBe(0.5);
  });
});
