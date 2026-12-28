import type { IconName } from '@/components/ui/icon';

import type { Language } from './types';

/**
 * The "what's new" pop-up, one entry per APK. The key is the release number (the N in
 * `ma3an-vN-<date>.apk`); the highest key is the release this build is.
 *
 * For a new APK, add ONE entry on top. Write what the two of them will notice, not what changed
 * in the code: a few short lines, warm, everyday Egyptian and plain English. Put each line in its
 * group; an empty group is not shown. Keep old entries, so someone who skipped an update still
 * reads what they missed.
 */
export type ReleaseNote = { icon: IconName } & Record<Language, string>;

/** The order the pop-up shows the groups in. Their headings are `whatsNew.group.*`. */
export const GROUPS = ['features', 'improvements', 'fixes'] as const;

export type ReleaseGroup = (typeof GROUPS)[number];

export type Release = Record<ReleaseGroup, readonly ReleaseNote[]>;

/** ⚠️ Version 11: set to `false` if قعدتنا is not in the APK. */
const MONTHLY_MOMENT_READY = true;

export const RELEASES: Record<number, Release> = {
  12: {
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
};
