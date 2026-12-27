// What counts as one emoji. The same rule as private.is_single_emoji() in the database (a test
// keeps the ranges equal). The database cannot read a sealed reaction, so the app checks those.

/** Unicode's Extended_Pictographic without flag letters and skin tones, as the migration has it. */
export const PICTOGRAPHIC = String.raw`\u00A9\u00AE\u203C\u2049\u2122\u2139\u2194-\u2199\u21A9-\u21AA\u231A-\u231B\u2328\u23CF\u23E9-\u23F3\u23F8-\u23FA\u24C2\u25AA-\u25AB\u25B6\u25C0\u25FB-\u25FE\u2600-\u2604\u260E\u2611\u2614-\u2615\u2618\u261D\u2620\u2622-\u2623\u2626\u262A\u262E-\u262F\u2638-\u263A\u2640\u2642\u2648-\u2653\u265F-\u2660\u2663\u2665-\u2666\u2668\u267B\u267E-\u267F\u2692-\u2697\u2699\u269B-\u269C\u26A0-\u26A1\u26A7\u26AA-\u26AB\u26B0-\u26B1\u26BD-\u26BE\u26C4-\u26C5\u26C8\u26CE-\u26CF\u26D1\u26D3-\u26D4\u26E9-\u26EA\u26F0-\u26F5\u26F7-\u26FA\u26FD\u2702\u2705\u2708-\u270D\u270F\u2712\u2714\u2716\u271D\u2721\u2728\u2733-\u2734\u2744\u2747\u274C\u274E\u2753-\u2755\u2757\u2763-\u2764\u2795-\u2797\u27A1\u27B0\u27BF\u2934-\u2935\u2B05-\u2B07\u2B1B-\u2B1C\u2B50\u2B55\u3030\u303D\u3297\u3299\U0001F004\U0001F02C-\U0001F02F\U0001F094-\U0001F09F\U0001F0AF-\U0001F0B0\U0001F0C0\U0001F0CF-\U0001F0D0\U0001F0F6-\U0001F0FF\U0001F170-\U0001F171\U0001F17E-\U0001F17F\U0001F18E\U0001F191-\U0001F19A\U0001F1AE-\U0001F1E5\U0001F201-\U0001F20F\U0001F21A\U0001F22F\U0001F232-\U0001F23A\U0001F23C-\U0001F23F\U0001F249-\U0001F25F\U0001F266-\U0001F321\U0001F324-\U0001F393\U0001F396-\U0001F397\U0001F399-\U0001F39B\U0001F39E-\U0001F3F0\U0001F3F3-\U0001F3F5\U0001F3F7-\U0001F3FA\U0001F400-\U0001F4FD\U0001F4FF-\U0001F53D\U0001F549-\U0001F54E\U0001F550-\U0001F567\U0001F56F-\U0001F570\U0001F573-\U0001F57A\U0001F587\U0001F58A-\U0001F58D\U0001F590\U0001F595-\U0001F596\U0001F5A4-\U0001F5A5\U0001F5A8\U0001F5B1-\U0001F5B2\U0001F5BC\U0001F5C2-\U0001F5C4\U0001F5D1-\U0001F5D3\U0001F5DC-\U0001F5DE\U0001F5E1\U0001F5E3\U0001F5E8\U0001F5EF\U0001F5F3\U0001F5FA-\U0001F64F\U0001F680-\U0001F6C5\U0001F6CB-\U0001F6D2\U0001F6D5-\U0001F6E5\U0001F6E9\U0001F6EB-\U0001F6F0\U0001F6F3-\U0001F6FF\U0001F7DA-\U0001F7FF\U0001F80C-\U0001F80F\U0001F848-\U0001F84F\U0001F85A-\U0001F85F\U0001F888-\U0001F88F\U0001F8AE-\U0001F8AF\U0001F8BC-\U0001F8BF\U0001F8C2-\U0001F8CF\U0001F8D9-\U0001F8FF\U0001F90C-\U0001F93A\U0001F93C-\U0001F945\U0001F947-\U0001F9FF\U0001FA58-\U0001FA5F\U0001FA6E-\U0001FAFF\U0001FC00-\U0001FFFD`;

/** The database writes code points as \\uXXXX and \\UXXXXXXXX; JavaScript as \\u{X}. */
const js = (ranges: string) => ranges.replace(/\\(?:u([0-9A-F]{4})|U([0-9A-F]{8}))/g, '\\u{$1$2}');

const ONE = `[${js(PICTOGRAPHIC)}]\\u{FE0F}?[\\u{1F3FB}-\\u{1F3FF}]?`;
const SINGLE = new RegExp(
  `^(?:${ONE}(?:\\u{200D}${ONE}){0,3}` +
    '|[\\u{1F1E6}-\\u{1F1FF}]{2}' +
    '|[0-9#*]\\u{FE0F}?\\u{20E3}' +
    '|\\u{1F3F4}[\\u{E0020}-\\u{E007E}]{1,6}\\u{E007F})$',
  'u',
);

/** The emoji a text ends with, whole: what one backspace takes. */
export const LAST_EMOJI = new RegExp(
  `(?:${ONE}(?:\\u{200D}${ONE})*` +
    '|[\\u{1F1E6}-\\u{1F1FF}]{2}' +
    '|[0-9#*]\\u{FE0F}?\\u{20E3}' +
    '|\\u{1F3F4}[\\u{E0020}-\\u{E007E}]{1,6}\\u{E007F})$',
  'u',
);

/** The database column holds 16 characters. */
export function isSingleEmoji(text: unknown): text is string {
  return typeof text === 'string' && [...text].length <= 16 && SINGLE.test(text);
}

const SEQUENCE = new RegExp(
  `${ONE}(?:\\u{200D}${ONE})*` +
    '|[\\u{1F1E6}-\\u{1F1FF}]{2}' +
    '|[0-9#*]\\u{FE0F}?\\u{20E3}' +
    '|\\u{1F3F4}[\\u{E0020}-\\u{E007E}]{1,6}\\u{E007F}',
  'gu',
);

/** How many emojis a message is, when it is nothing but emojis and spaces; else 0. */
export function emojiOnly(text: string): number {
  let count = 0;
  const rest = text.replace(SEQUENCE, () => {
    count += 1;
    return '';
  });
  return rest.trim() === '' ? count : 0;
}
