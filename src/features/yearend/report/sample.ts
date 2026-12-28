/** MA3-322: a made-up year to build and look at the report with, using bundled files only. */
import type { ShelfYear, YearReport } from './types';

const rose = require('../../../../assets/stickers/noto-u1f339.png');
const cake = require('../../../../assets/stickers/noto-u1f370.png');
const hug = require('../../../../assets/stickers/noto-u1f917.png');
const bird = require('../../../../assets/sounds/bird.wav');
const day = require('../../../../assets/sounds/forest-day.wav');

export function sampleReport(year: number): YearReport {
  return {
    year,
    me: {
      name: 'خالد',
      photos: [
        { id: 'm1', source: cake, month: 3 },
        { id: 'm2', source: hug, month: 9 },
      ],
      letter: 'سنة كاملة وإنتِ أحلى حاجة فيها. شكراً إنك فضلتي جنبي في الأيام التقيلة قبل الحلوة.',
      predictions: ['هتسافري المكان اللي نفسك فيه', 'هتضحكي أكتر من السنة دي'],
      word: 'سند',
      quiz: [{ id: 'q1', question: 'أكتر يوم حبيتيه معايا؟', answer: 'يوم المطر على الكورنيش' }],
      thanks: 'شكراً على كل كوباية شاي من غير ما أطلب.',
      goal: 'نتمشى مع بعض كل أسبوع',
      capsuleSealed: true,
      wish: 'نكمّل السنة الجاية وإيدي في إيدك.',
    },
    partner: {
      name: 'نور',
      photos: [
        { id: 'p1', source: rose, month: 2 },
        { id: 'p2', source: hug, month: 7 },
        { id: 'p3', source: cake, month: 11 },
      ],
      letter:
        'حبيبي، السنة دي عدّت بسرعة عشان كنت معايا. بحب طريقتك وإنت بتهدّيني، وبحب إننا بنعرف نضحك حتى وإحنا زعلانين.',
      screenshot: { source: hug, caption: 'ساعة ما قلت «أنا جاي» وكنت تحت البيت فعلاً' },
      predictions: ['هتاخد الخطوة اللي خايف منها وتفرح بيها'],
      voice: { source: bird, durationMs: 8000 },
      video: { source: '', poster: rose, durationMs: 12_000 },
      song: { source: day, title: 'أغنيتنا' },
      word: 'أمان',
      quiz: [{ id: 'q2', question: 'إيه أكتر حاجة بتضحكك فيا؟', answer: 'وشّك وإنتِ جعانة' }],
      thanks: 'شكراً إنك بتسمعني للآخر.',
      goal: 'نطبخ أكلة جديدة كل شهر',
      capsuleSealed: true,
      wish: 'يا رب نفضل بنختار بعض كل يوم.',
    },
    numbers: {
      daysTogether: 365,
      messages: 12480,
      memories: 46,
      voiceNotes: 310,
      lovedDay: { date: `${year}-07-14`, note: 'أول مرة نشوف البحر سوا' },
    },
    openedCapsules: [{ from: 'partner', text: 'لو بتقرا ده، يبقى إحنا لسه بنضحك سوا.' }],
  };
}

export const sampleShelf: ShelfYear[] = [
  { year: 2026, open: true, cover: rose },
  { year: 2025, open: true, cover: cake },
];
