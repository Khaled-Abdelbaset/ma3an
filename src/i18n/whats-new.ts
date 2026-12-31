import type { IconName } from '@/components/ui/icon';

import type { Language } from './types';

/**
 * The "what's new" pop-up and the updates page, one entry per APK. The key is the release number (the N in
 * `ma3an-vN-<date>.apk`); the highest key is the release this build is.
 *
 * For a new APK, add ONE entry on top. Write what the two of them will notice, not what changed
 * in the code: a few short lines, warm, everyday Egyptian and plain English. Put each line in its
 * group; an empty group is not shown. Keep old entries, so someone who skipped an update still
 * reads what they missed.
 *
 * `date` is the one in the APK's file name. Versions up to 10 came before the pop-up and show on
 * the updates page only; their lines come from `docs/HANDOVER.md`, and a version it says nothing
 * about has a date and no lines.
 */
export type ReleaseNote = { icon: IconName } & Record<Language, string>;

/** The order the pop-up shows the groups in. Their headings are `whatsNew.group.*`. */
export const GROUPS = ['features', 'improvements', 'fixes'] as const;

export type ReleaseGroup = (typeof GROUPS)[number];

export type Release = Record<ReleaseGroup, readonly ReleaseNote[]> & {
  /** `YYYY-MM-DD`. Left out when it is not known. */
  date?: string;
};

/** ⚠️ Version 11: set to `false` if قعدتنا is not in the APK. */
const MONTHLY_MOMENT_READY = true;

export const RELEASES: Record<number, Release> = {
  14: {
    date: '2026-12-31',
    features: [
      {
        icon: 'camera-outline',
        ar: 'آخر صورة في السنة: لما حكاية سنتنا تخلص، اتصوروا سيلفي سوا وتتحفظ معاها',
        en: 'The last photo of the year: when our year story ends, take a selfie together and it is kept with it',
      },
    ],
    improvements: [
      {
        icon: 'party-popper',
        ar: 'مفاجأة نص الليل بتتفتح لوحدها أول ما تفتحوا التطبيق في السنة الجديدة',
        en: 'The midnight surprise opens by itself the first time you open the app in the new year',
      },
      {
        icon: 'email-outline',
        ar: 'اكتبوا براحتكم في حكاية سنتنا، الجوابات والكلام من غير حد',
        en: 'Write as much as you like in our year story: letters and words have no limit',
      },
      {
        icon: 'image-outline',
        ar: 'الكلام اللي تحت الصور وأحلى ٣ صور بقوا يبانوا في حكاية السنة',
        en: 'Photo captions and your top 3 now show in the year report',
      },
    ],
    fixes: [],
  },
  13: {
    date: '2026-12-29',
    features: [
      {
        icon: 'star-outline',
        ar: 'حكاية سنتنا: ضيفوا صور وجوابات وفيديو، وتتفتح ٣١ ديسمبر الساعة ١١ بالليل، ومفاجأة صغيرة نص الليل',
        en: 'Our year story: add photos, letters and video; it opens on 31 December at 11 PM, with a small midnight surprise',
      },
      {
        icon: 'message-outline',
        ar: 'خط في الشات بيقولك الرسايل الجديدة بتبدأ منين',
        en: 'A line in the chat shows where the new messages start',
      },
      {
        icon: 'clock-outline',
        ar: 'صفحة بكل التحديثات ومواعيدها من حسابي',
        en: 'A page with every update and its date, from your profile',
      },
    ],
    improvements: [
      {
        icon: 'heart-outline',
        ar: 'شكل جديد أدفى للعناوين والكروت والزراير والإضافة، وورقة السر بشمعة وختم',
        en: 'A warmer look for titles, cards, buttons and adding, with a candle and wax seal for secrets',
      },
    ],
    fixes: [
      {
        icon: 'sticker-emoji',
        ar: 'درج الستيكرز مابقاش يترعش وانتوا بتسحبوه',
        en: 'The sticker drawer no longer shakes when you drag it',
      },
    ],
  },
  12: {
    date: '2026-12-28',
    features: [
      {
        icon: 'sticker-emoji',
        ar: 'درج الستيكرز بقى بشريط صغير، وبحث واحد يلاقي الإيموجي والستيكرز',
        en: 'A neat bar on the sticker drawer, with one search for emojis and stickers',
      },
    ],
    improvements: [
      {
        icon: 'email-outline',
        ar: 'سجل أسرارنا بقى سطور خفيفة وكلام أبسط',
        en: 'Our secrets history is now light lines in simpler words',
      },
      {
        icon: 'microphone-outline',
        ar: 'الرسالة السرية الصوتية بقت لحد عشرين ثانية',
        en: 'A secret voice note can now be twenty seconds',
      },
      {
        icon: 'delete-outline',
        ar: 'تقدروا تمسحوا اللي ضفتوه في قعدتنا، أو الصورة قبل ما تحفظوها',
        en: 'Delete what you added to our Monthly Moment, or a photo before saving',
      },
    ],
    fixes: [
      {
        icon: 'volume-off',
        ar: 'الفويس بيقف لما تبعدوا الموبايل عن ودنكم',
        en: 'A voice note stops when you take the phone from your ear',
      },
      {
        icon: 'gesture-swipe-vertical',
        ar: 'درج الستيكرز بقى أنعم وإنتوا بتسحبوه',
        en: 'The sticker drawer drags more smoothly',
      },
    ],
  },
  11: {
    date: '2026-12-28',
    features: MONTHLY_MOMENT_READY
      ? [
          {
            icon: 'calendar-heart',
            ar: 'قعدتنا: يوم في الشهر لينا إحنا الاتنين، نحكي فيه اللي فات',
            en: 'Our Monthly Moment: a day each month, just us, to talk it over',
          },
        ]
      : [],
    improvements: [
      {
        icon: 'tree',
        ar: 'شجرة ذكرياتنا بقت شبه الشجر بجد، وسماها ماشية مع ساعتك',
        en: 'Our memory tree looks like a real one, and its sky follows your clock',
      },
      {
        icon: 'email-heart-outline',
        ar: 'إضافة ذكرى أو ميعاد بقت على كارت واحد، والأظرف بقت شبه الأظرف',
        en: 'Add a memory or a date on one card, and envelopes look like envelopes',
      },
      {
        icon: 'sticker-emoji',
        ar: 'رياكشنات وإيموجي في درج صغير، وستيكرز أونلاين تدوّر عليها من جواه',
        en: 'Reactions and emoji in neat drawers, with online sticker search inside',
      },
    ],
    fixes: [
      {
        icon: 'microphone-outline',
        ar: 'بقيتوا تقدّموا وتأخّروا في الفويس زي ما تحبوا',
        en: 'You can jump to any moment in a voice note',
      },
      {
        icon: 'image-outline',
        ar: 'صورنا في الشات بقت واضحة',
        en: 'Our photos in the chat are sharp now',
      },
    ],
  },
  10: {
    date: '2026-12-27',
    features: [
      {
        icon: 'emoticon-happy-outline',
        ar: 'كل الإيموجي ببحث، وستيكرز أونلاين',
        en: 'All emojis with search, and online stickers',
      },
    ],
    improvements: [
      {
        icon: 'microphone-outline',
        ar: 'الفويس: واحد بس بيشتغل، وتقدّموا فيه، وتعرفوا إنه اتسمع، وتسمعوه على ودنكم',
        en: 'Voice notes: one at a time, seek, Played, and raise to your ear',
      },
      {
        icon: 'chat-outline',
        ar: 'الشات وحالة حبيبكم بقوا أسرع',
        en: 'A faster chat and partner status',
      },
      {
        icon: 'check-all',
        ar: 'علامة القراية بقت شغالة من الأول',
        en: 'Read receipts are on by default',
      },
      {
        icon: 'translate',
        ar: 'الكلام كله بقى بالمصري',
        en: 'The Arabic is now everyday Egyptian',
      },
      {
        icon: 'leaf',
        ar: 'الأظرف وورق الشجر ولمسة الغابة',
        en: 'Envelopes, leaves and a touch of the forest',
      },
    ],
    fixes: [],
  },
  9: {
    date: '2026-12-27',
    features: [],
    improvements: [],
    fixes: [
      {
        icon: 'microphone-outline',
        ar: 'إرسال السر الصوتي اتظبط',
        en: 'Sending a secret voice note is fixed',
      },
    ],
  },
  8: {
    date: '2026-12-26',
    features: [
      {
        icon: 'forest',
        ar: 'غابة ذكرياتنا وحاجات زيادة فيها',
        en: 'Our memory forest, with extras',
      },
      {
        icon: 'palette-outline',
        ar: 'ثيمات للشات',
        en: 'Chat themes',
      },
    ],
    improvements: [
      {
        icon: 'email-heart-outline',
        ar: 'تعديلات في الأسرار والرسايل المتأجلة والمواعيد',
        en: 'Changes to secrets, scheduled messages and dates',
      },
      {
        icon: 'bell-outline',
        ar: 'أصوات للإشعارات',
        en: 'Notification sounds',
      },
    ],
    fixes: [],
  },
  7: {
    date: '2026-12-26',
    features: [],
    improvements: [],
    fixes: [],
  },
  6: {
    date: '2026-12-26',
    features: [
      {
        icon: 'tree',
        ar: 'أول شجرة لذكرياتنا',
        en: 'Our first Memory Tree',
      },
    ],
    improvements: [],
    fixes: [],
  },
  5: {
    date: '2026-12-25',
    features: [
      {
        icon: 'shield-lock-outline',
        ar: 'خصوصية أكتر ونسخة احتياطية',
        en: 'More privacy, and backup',
      },
    ],
    improvements: [
      {
        icon: 'flower-outline',
        ar: 'شكل أهدى',
        en: 'A calmer design',
      },
    ],
    fixes: [
      {
        icon: 'wrench-outline',
        ar: 'تصليح حاجات من التجربة',
        en: 'Fixes from testing',
      },
    ],
  },
  4: {
    date: '2026-12-24',
    features: [],
    improvements: [],
    fixes: [
      {
        icon: 'wrench-outline',
        ar: 'تصليحات من جولتين تجربة',
        en: 'Fixes from two rounds of testing',
      },
    ],
  },
  3: {
    date: '2026-12-24',
    features: [],
    improvements: [],
    fixes: [],
  },
  2: {
    date: '2026-12-24',
    features: [],
    improvements: [],
    fixes: [],
  },
};
