import { defineAssets } from './assets';

/**
 * Every Lottie, sticker and sound the app ships. Each file needs a row in `assets/LICENSES.md`
 * (see docs/ASSETS.md). The key is the file name without its extension. Example:
 *
 *   checkmark: { kind: 'lottie', file: 'checkmark.json', source: require('../../assets/lottie/checkmark.json') },
 */
export const assets = defineAssets({
  'noto-u2764': {
    kind: 'sticker',
    file: 'noto-u2764.png',
    source: require('../../assets/stickers/noto-u2764.png'),
  },
  'noto-u1f970': {
    kind: 'sticker',
    file: 'noto-u1f970.png',
    source: require('../../assets/stickers/noto-u1f970.png'),
  },
  'noto-u1f60d': {
    kind: 'sticker',
    file: 'noto-u1f60d.png',
    source: require('../../assets/stickers/noto-u1f60d.png'),
  },
  'noto-u1f618': {
    kind: 'sticker',
    file: 'noto-u1f618.png',
    source: require('../../assets/stickers/noto-u1f618.png'),
  },
  'noto-u1f617': {
    kind: 'sticker',
    file: 'noto-u1f617.png',
    source: require('../../assets/stickers/noto-u1f617.png'),
  },
  'noto-u1f917': {
    kind: 'sticker',
    file: 'noto-u1f917.png',
    source: require('../../assets/stickers/noto-u1f917.png'),
  },
  'noto-u1f602': {
    kind: 'sticker',
    file: 'noto-u1f602.png',
    source: require('../../assets/stickers/noto-u1f602.png'),
  },
  'noto-u1f923': {
    kind: 'sticker',
    file: 'noto-u1f923.png',
    source: require('../../assets/stickers/noto-u1f923.png'),
  },
  'noto-u1f60a': {
    kind: 'sticker',
    file: 'noto-u1f60a.png',
    source: require('../../assets/stickers/noto-u1f60a.png'),
  },
  'noto-u1f642': {
    kind: 'sticker',
    file: 'noto-u1f642.png',
    source: require('../../assets/stickers/noto-u1f642.png'),
  },
  'noto-u1f622': {
    kind: 'sticker',
    file: 'noto-u1f622.png',
    source: require('../../assets/stickers/noto-u1f622.png'),
  },
  'noto-u1f62d': {
    kind: 'sticker',
    file: 'noto-u1f62d.png',
    source: require('../../assets/stickers/noto-u1f62d.png'),
  },
  'noto-u1f621': {
    kind: 'sticker',
    file: 'noto-u1f621.png',
    source: require('../../assets/stickers/noto-u1f621.png'),
  },
  'noto-u1f97a': {
    kind: 'sticker',
    file: 'noto-u1f97a.png',
    source: require('../../assets/stickers/noto-u1f97a.png'),
  },
  'noto-u1f634': {
    kind: 'sticker',
    file: 'noto-u1f634.png',
    source: require('../../assets/stickers/noto-u1f634.png'),
  },
  'noto-u1f914': {
    kind: 'sticker',
    file: 'noto-u1f914.png',
    source: require('../../assets/stickers/noto-u1f914.png'),
  },
  'noto-u1f44d': {
    kind: 'sticker',
    file: 'noto-u1f44d.png',
    source: require('../../assets/stickers/noto-u1f44d.png'),
  },
  'noto-u1f44f': {
    kind: 'sticker',
    file: 'noto-u1f44f.png',
    source: require('../../assets/stickers/noto-u1f44f.png'),
  },
  'noto-u1f64f': {
    kind: 'sticker',
    file: 'noto-u1f64f.png',
    source: require('../../assets/stickers/noto-u1f64f.png'),
  },
  'noto-u1f389': {
    kind: 'sticker',
    file: 'noto-u1f389.png',
    source: require('../../assets/stickers/noto-u1f389.png'),
  },
  'noto-u1f525': {
    kind: 'sticker',
    file: 'noto-u1f525.png',
    source: require('../../assets/stickers/noto-u1f525.png'),
  },
  'noto-u1f339': {
    kind: 'sticker',
    file: 'noto-u1f339.png',
    source: require('../../assets/stickers/noto-u1f339.png'),
  },
  'noto-u1f495': {
    kind: 'sticker',
    file: 'noto-u1f495.png',
    source: require('../../assets/stickers/noto-u1f495.png'),
  },
  'noto-u1f48b': {
    kind: 'sticker',
    file: 'noto-u1f48b.png',
    source: require('../../assets/stickers/noto-u1f48b.png'),
  },
  heartbeat: {
    kind: 'sound',
    file: 'heartbeat.wav',
    source: require('../../assets/sounds/heartbeat.wav'),
  },
  kiss: {
    kind: 'sound',
    file: 'kiss.wav',
    source: require('../../assets/sounds/kiss.wav'),
  },
  chime: {
    kind: 'sound',
    file: 'chime.wav',
    source: require('../../assets/sounds/chime.wav'),
  },
  'secret-open': {
    kind: 'sound',
    file: 'secret-open.wav',
    source: require('../../assets/sounds/secret-open.wav'),
  },
  bird: {
    kind: 'sound',
    file: 'bird.wav',
    source: require('../../assets/sounds/bird.wav'),
  },
  knock: {
    kind: 'sound',
    file: 'knock.wav',
    source: require('../../assets/sounds/knock.wav'),
  },
});
