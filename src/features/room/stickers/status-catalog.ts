/**
 * Our own stickers, four for each status preset (docs/STICKERS.md, "Status stickers"). They are
 * drawn in code from the scene written here, so they add almost nothing to the app's size. A
 * message stores only the id (`st/<name>`); the database keeps the same list
 * (private.sticker_sendable) and `status-catalog.test.ts` fails when the two differ.
 *
 * Pure data with no React, so another feature (a secret message, later) can use the same list.
 */
import type { PresetId } from '@/features/status/logic';

export type Tone = 'peach' | 'lilac' | 'butter' | 'sky' | 'coral' | 'mint';
export type Eyes = 'dot' | 'happy' | 'closed' | 'sad' | 'angry' | 'heart' | 'wide' | 'wink';
export type Mouth = 'smile' | 'grin' | 'frown' | 'oh' | 'flat' | 'kiss' | 'wavy';

/** One of our two round friends, in a 120 by 120 box. `r` is half its width. */
export type Friend = {
  x: number;
  y: number;
  r: number;
  tone: Tone;
  eyes: Eyes;
  mouth: Mouth;
  tilt?: number;
  arms?: 'out' | 'up' | 'hold';
  tears?: boolean;
};

export type PropKind =
  | 'heart'
  | 'flower'
  | 'envelope'
  | 'thought'
  | 'sun'
  | 'confetti'
  | 'balloon'
  | 'note'
  | 'cloud'
  | 'drop'
  | 'bolt'
  | 'puff'
  | 'hourglass'
  | 'clock'
  | 'phone'
  | 'mug'
  | 'laptop'
  | 'briefcase'
  | 'papers'
  | 'book'
  | 'pencil'
  | 'bulb'
  | 'star'
  | 'moon'
  | 'zed'
  | 'blanket';

/** A thing in the scene: what, where, and how big (1 is about 24 units wide). */
export type Item = readonly [kind: PropKind, x: number, y: number, size?: number];

/** How the whole sticker moves in the chat. */
export type Motion = 'bob' | 'sway' | 'beat' | 'jiggle' | 'breathe';

export type Scene = {
  friends: readonly Friend[];
  /** Drawn with the friends and moving with them. */
  props?: readonly Item[];
  /** Small things that float on their own while the sticker plays. */
  floaters?: readonly Item[];
  motion: Motion;
};

export type StatusSticker = {
  /** What a message stores, e.g. 'st/love-hug'. */
  id: string;
  preset: PresetId;
  nameAr: string;
  nameEn: string;
  scene: Scene;
};

/** One friend in the middle. */
const one = (tone: Tone, eyes: Eyes, mouth: Mouth, extra: Partial<Friend> = {}): Friend => ({
  x: 60,
  y: 68,
  r: 36,
  tone,
  eyes,
  mouth,
  ...extra,
});

/** The two of us side by side, leaning together by default. */
const two = (
  left: Partial<Friend> & Pick<Friend, 'eyes' | 'mouth'>,
  right: Partial<Friend> & Pick<Friend, 'eyes' | 'mouth'>,
): Friend[] => [
  { x: 41, y: 74, r: 28, tone: 'peach', tilt: 8, ...left },
  { x: 81, y: 74, r: 28, tone: 'lilac', tilt: -8, ...right },
];

const sticker = (
  preset: PresetId,
  name: string,
  nameAr: string,
  nameEn: string,
  scene: Scene,
): StatusSticker => ({
  id: `st/${preset.replace('_', '-')}-${name}`,
  preset,
  nameAr,
  nameEn,
  scene,
});

export const STATUS_STICKERS: readonly StatusSticker[] = [
  sticker('love', 'hug', 'حضن كبير', 'Big hug', {
    friends: two(
      { eyes: 'closed', mouth: 'smile', arms: 'hold', tilt: 12 },
      { eyes: 'closed', mouth: 'smile', arms: 'hold', tilt: -12 },
    ),
    floaters: [['heart', 60, 26, 1.2]],
    motion: 'sway',
  }),
  sticker('love', 'kiss', 'بوسة', 'A kiss', {
    friends: two({ eyes: 'closed', mouth: 'kiss' }, { eyes: 'closed', mouth: 'kiss' }),
    floaters: [
      ['heart', 60, 34, 1],
      ['heart', 82, 20, 0.6],
      ['heart', 38, 22, 0.5],
    ],
    motion: 'bob',
  }),
  sticker('love', 'heart', 'قلبي ليك', 'My heart is yours', {
    friends: [one('peach', 'happy', 'grin', { y: 58, r: 32, arms: 'hold' })],
    props: [['heart', 60, 90, 2.1]],
    floaters: [
      ['heart', 20, 34, 0.6],
      ['heart', 101, 46, 0.7],
    ],
    motion: 'beat',
  }),
  sticker('love', 'flower', 'وردة ليك', 'A flower for you', {
    friends: [one('peach', 'heart', 'smile', { x: 52, arms: 'out' })],
    props: [['flower', 96, 66, 1.4]],
    floaters: [['heart', 90, 24, 0.7]],
    motion: 'sway',
  }),

  sticker('miss_you', 'reach', 'وحشتني', 'I miss you', {
    friends: [one('lilac', 'wide', 'wavy', { arms: 'up' })],
    floaters: [
      ['heart', 20, 24, 0.8],
      ['heart', 98, 20, 1],
    ],
    motion: 'bob',
  }),
  sticker('miss_you', 'letter', 'رسالة شوق', 'A letter for you', {
    friends: [one('butter', 'sad', 'smile', { y: 60, r: 32, arms: 'hold' })],
    props: [['envelope', 60, 92, 1.7]],
    floaters: [['heart', 98, 30, 0.8]],
    motion: 'sway',
  }),
  sticker('miss_you', 'thinking', 'على بالي', 'On my mind', {
    friends: [one('sky', 'happy', 'smile', { x: 48, y: 78, r: 30 })],
    props: [['thought', 80, 32, 1.6]],
    floaters: [['heart', 82, 30, 0.9]],
    motion: 'breathe',
  }),
  sticker('miss_you', 'come', 'تعالى جنبي', 'Come closer', {
    friends: [
      { x: 30, y: 78, r: 23, tone: 'peach', eyes: 'sad', mouth: 'frown', arms: 'out' },
      { x: 92, y: 78, r: 23, tone: 'lilac', eyes: 'sad', mouth: 'frown', arms: 'out' },
    ],
    floaters: [
      ['heart', 50, 40, 0.6],
      ['heart', 62, 28, 0.8],
      ['heart', 74, 42, 0.5],
    ],
    motion: 'bob',
  }),

  sticker('happy', 'yay', 'يا سلام!', 'Yay!', {
    friends: [one('butter', 'happy', 'grin', { arms: 'up' })],
    floaters: [['confetti', 60, 40, 2.3]],
    motion: 'bob',
  }),
  sticker('happy', 'sunshine', 'صباح منوّر', 'Sunny morning', {
    friends: [one('peach', 'wink', 'grin', { x: 52, y: 76, r: 32 })],
    props: [['sun', 92, 28, 1.6]],
    motion: 'sway',
  }),
  sticker('happy', 'dance', 'نرقص سوا', 'Dance with me', {
    friends: two(
      { eyes: 'happy', mouth: 'grin', arms: 'up', tilt: -10 },
      { eyes: 'happy', mouth: 'grin', arms: 'up', tilt: 10 },
    ),
    floaters: [
      ['note', 28, 26, 1],
      ['note', 92, 20, 0.8],
    ],
    motion: 'jiggle',
  }),
  sticker('happy', 'balloon', 'طاير من الفرحة', 'Floating with joy', {
    friends: [one('mint', 'happy', 'smile', { x: 46, y: 80, r: 28, arms: 'out' })],
    props: [['balloon', 88, 40, 1.9]],
    floaters: [['star', 24, 30, 0.7]],
    motion: 'bob',
  }),

  sticker('sad', 'tears', 'زعلان شوية', 'A bit sad', {
    friends: [one('sky', 'sad', 'frown', { tears: true })],
    floaters: [['drop', 100, 58, 0.8]],
    motion: 'breathe',
  }),
  sticker('sad', 'rain', 'يوم غيم', 'Cloudy day', {
    friends: [one('lilac', 'sad', 'flat', { y: 82, r: 28 })],
    props: [['cloud', 60, 28, 2.2]],
    floaters: [
      ['drop', 40, 46, 0.6],
      ['drop', 60, 50, 0.6],
      ['drop', 80, 46, 0.6],
    ],
    motion: 'breathe',
  }),
  sticker('sad', 'hugme', 'محتاج حضن', 'I need a hug', {
    friends: [one('peach', 'wide', 'wavy', { arms: 'out' })],
    floaters: [['heart', 96, 24, 0.8]],
    motion: 'sway',
  }),
  sticker('sad', 'comfort', 'أنا معاك', "I'm here", {
    friends: two(
      { eyes: 'sad', mouth: 'frown', tears: true, tilt: 14 },
      { eyes: 'closed', mouth: 'smile', arms: 'hold', tilt: -14 },
    ),
    floaters: [['heart', 62, 30, 0.9]],
    motion: 'breathe',
  }),

  sticker('angry', 'grumpy', 'متضايق', 'Grumpy', {
    friends: [one('coral', 'angry', 'frown')],
    floaters: [
      ['puff', 22, 30, 1],
      ['puff', 98, 30, 1],
    ],
    motion: 'jiggle',
  }),
  sticker('angry', 'storm', 'على آخري', 'About to blow', {
    friends: [one('coral', 'angry', 'wavy', { y: 82, r: 28 })],
    props: [['cloud', 60, 28, 2.1]],
    floaters: [
      ['bolt', 40, 46, 0.9],
      ['bolt', 82, 46, 0.9],
    ],
    motion: 'jiggle',
  }),
  sticker('angry', 'pout', 'مش هكلمك', 'Not talking to you', {
    friends: two(
      { eyes: 'angry', mouth: 'flat', tilt: -14 },
      { eyes: 'sad', mouth: 'oh', tilt: 6, arms: 'out' },
    ),
    floaters: [['puff', 24, 34, 0.8]],
    motion: 'breathe',
  }),
  sticker('angry', 'makeup', 'صالحني', 'Make it up to me', {
    friends: [one('butter', 'wink', 'flat', { x: 52 })],
    props: [['flower', 98, 84, 1.1]],
    floaters: [['puff', 96, 28, 0.7]],
    motion: 'sway',
  }),

  sticker('waiting', 'hourglass', 'مستنيك', 'Waiting for you', {
    friends: [one('mint', 'dot', 'flat', { x: 48, r: 32 })],
    props: [['hourglass', 96, 74, 1.4]],
    motion: 'sway',
  }),
  sticker('waiting', 'clock', 'فينك؟', 'Where are you?', {
    friends: [one('sky', 'wide', 'oh', { y: 78, r: 30 })],
    props: [['clock', 90, 30, 1.6]],
    motion: 'jiggle',
  }),
  sticker('waiting', 'phone', 'كلّمني', 'Call me', {
    friends: [one('peach', 'wide', 'smile', { y: 62, r: 32, arms: 'hold' })],
    props: [['phone', 60, 92, 1.3]],
    floaters: [
      ['note', 20, 32, 0.8],
      ['heart', 100, 28, 0.7],
    ],
    motion: 'bob',
  }),
  sticker('waiting', 'tea', 'الشاي جاهز', 'Tea is ready', {
    friends: [one('lilac', 'happy', 'smile', { x: 46, r: 30 })],
    props: [['mug', 92, 84, 1.5]],
    floaters: [['puff', 92, 56, 0.6]],
    motion: 'breathe',
  }),

  sticker('at_work', 'laptop', 'في الشغل', 'At work', {
    friends: [one('sky', 'dot', 'flat', { y: 58, r: 32 })],
    props: [['laptop', 60, 90, 2.1]],
    motion: 'breathe',
  }),
  sticker('at_work', 'briefcase', 'رايح الشغل', 'Off to work', {
    friends: [one('mint', 'happy', 'grin', { x: 48, arms: 'out' })],
    props: [['briefcase', 96, 84, 1.3]],
    motion: 'bob',
  }),
  sticker('at_work', 'busy', 'مشغول خالص', 'So busy', {
    friends: [one('butter', 'wide', 'wavy', { y: 62, r: 30, arms: 'up' })],
    props: [
      ['papers', 34, 92, 1.4],
      ['mug', 92, 92, 1.1],
    ],
    floaters: [['drop', 98, 36, 0.7]],
    motion: 'jiggle',
  }),
  sticker('at_work', 'soon', 'راجعلك قريب', 'Back to you soon', {
    friends: [one('peach', 'wink', 'smile', { y: 60, r: 32 })],
    props: [['laptop', 60, 92, 1.9]],
    floaters: [['heart', 98, 28, 0.9]],
    motion: 'sway',
  }),

  sticker('studying', 'book', 'بذاكر', 'Studying', {
    friends: [one('mint', 'closed', 'smile', { y: 58, r: 32 })],
    props: [['book', 60, 92, 2]],
    motion: 'breathe',
  }),
  sticker('studying', 'notes', 'بكتب', 'Taking notes', {
    friends: [one('lilac', 'dot', 'wavy', { x: 50, arms: 'out' })],
    props: [['pencil', 98, 68, 1.5]],
    motion: 'jiggle',
  }),
  sticker('studying', 'idea', 'فهمت!', 'Got it!', {
    friends: [one('butter', 'wide', 'grin', { y: 78, r: 30, arms: 'up' })],
    props: [['bulb', 60, 26, 1.4]],
    floaters: [
      ['star', 28, 28, 0.6],
      ['star', 92, 24, 0.7],
    ],
    motion: 'bob',
  }),
  sticker('studying', 'luck', 'ادعيلي', 'Wish me luck', {
    friends: [one('sky', 'sad', 'smile', { y: 62, r: 32, arms: 'hold' })],
    props: [['book', 60, 94, 1.5]],
    floaters: [
      ['star', 22, 28, 0.9],
      ['star', 100, 36, 0.7],
    ],
    motion: 'sway',
  }),

  sticker('sleeping', 'zzz', 'نايم', 'Fast asleep', {
    friends: [one('lilac', 'closed', 'oh')],
    floaters: [
      ['zed', 92, 40, 0.7],
      ['zed', 104, 22, 1],
    ],
    motion: 'breathe',
  }),
  sticker('sleeping', 'blanket', 'نعسان', 'So sleepy', {
    friends: [one('peach', 'closed', 'flat', { y: 62, r: 34 })],
    props: [['blanket', 60, 90, 3]],
    floaters: [['zed', 100, 28, 0.8]],
    motion: 'breathe',
  }),
  sticker('sleeping', 'goodnight', 'تصبح على خير', 'Good night', {
    friends: [one('sky', 'happy', 'smile', { x: 52, y: 78, r: 30 })],
    props: [['moon', 88, 32, 1.6]],
    floaters: [
      ['star', 24, 28, 0.7],
      ['star', 46, 16, 0.5],
    ],
    motion: 'sway',
  }),
  sticker('sleeping', 'together', 'ننام سوا', 'Sleep tight together', {
    friends: two(
      { eyes: 'closed', mouth: 'smile', tilt: 14 },
      { eyes: 'closed', mouth: 'oh', tilt: -14 },
    ),
    props: [['blanket', 60, 90, 3.2]],
    floaters: [
      ['zed', 98, 34, 0.7],
      ['heart', 60, 30, 0.7],
    ],
    motion: 'breathe',
  }),
];

const BY_ID = new Map(STATUS_STICKERS.map((s) => [s.id, s]));

export function statusSticker(id: string): StatusSticker | undefined {
  return BY_ID.get(id);
}
