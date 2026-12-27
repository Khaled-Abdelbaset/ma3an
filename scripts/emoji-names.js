// Builds src/features/reactions/emoji-names.ts from the Unicode CLDR annotation files, keeping
// only the words search needs. Download these four from
// https://github.com/unicode-org/cldr (release-49-1, folder common) into one folder, named:
//   annotations-en.xml  annotations-ar.xml  annotationsDerived-en.xml  annotationsDerived-ar.xml
// then: node scripts/emoji-names.js <folder>
const fs = require('fs');
const path = require('path');

const folder = process.argv[2];
if (!folder) throw new Error('usage: node scripts/emoji-names.js <folder with the four files>');

const bare = (emoji) => emoji.replace(/\uFE0F/g, '');
const unescape = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

/** emoji (no variation selector) -> its words, the name's first. */
function read(lang) {
  const words = new Map();
  for (const file of [`annotations-${lang}.xml`, `annotationsDerived-${lang}.xml`]) {
    const xml = fs.readFileSync(path.join(folder, file), 'utf8');
    for (const [, cp, tts, text] of xml.matchAll(
      /<annotation cp="([^"]*)"( type="tts")?>([^<]*)<\/annotation>/g,
    )) {
      const key = bare(unescape(cp));
      const list = unescape(text)
        .toLowerCase()
        .split(/[\s|:,()“”"]+/)
        .filter(Boolean);
      const old = words.get(key) ?? [];
      words.set(key, tts ? [...list, ...old] : [...old, ...list]);
    }
  }
  return words;
}

const list = fs.readFileSync('src/features/reactions/emoji-list.ts', 'utf8');
const emojis = [...list.matchAll(/^ {2}\w+:\s*'([^']+)',$/gm)].flatMap((match) =>
  match[1].split(' '),
);
const [en, ar] = [read('en'), read('ar')];

const lines = emojis.map((emoji) => {
  const words = [...(en.get(bare(emoji)) ?? []), ...(ar.get(bare(emoji)) ?? [])];
  if (words.length === 0) throw new Error(`no name for ${emoji}`);
  return `${emoji} ${[...new Set(words)].join(' ')}`;
});
if (lines.some((line) => /[`\\$]/.test(line))) throw new Error('a word needs escaping');

fs.writeFileSync(
  'src/features/reactions/emoji-names.ts',
  `// Built by scripts/emoji-names.js from Unicode CLDR 49.1 annotations (Unicode License v3, shown
// on the licences screen). Do not edit. One line per emoji: the emoji, then its English and
// Arabic words.
export const EMOJI_NAMES = \`
${lines.join('\n')}
\`;
`,
);
console.log(`${lines.length} emojis`);
