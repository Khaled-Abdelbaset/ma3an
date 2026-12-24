import {
  SOUND_ICON_IDS,
  SOUND_MAX_BYTES,
  SOUND_NAME_MAX,
  cleanName,
  ownSoundId,
  ownSoundItem,
  sniffFormat,
  soundIcon,
  soundPath,
  soundProblem,
  stepBefore,
} from './logic';

const ID = '0a1b2c3d-1111-4222-8333-444455556666';
const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

describe('sniffFormat', () => {
  it('knows the formats we keep from their first bytes', () => {
    expect(sniffFormat(bytes('\0\0\0\x18ftypM4A '))).toBe('m4a');
    expect(sniffFormat(bytes('OggS\0\x02'))).toBe('ogg');
    expect(sniffFormat(bytes('RIFF1234WAVEfmt '))).toBe('wav');
    expect(sniffFormat(bytes('ID3\x04'))).toBe('mp3');
    expect(sniffFormat(Uint8Array.of(0xff, 0xfb, 0x90, 0))).toBe('mp3');
  });

  it('refuses raw AAC, other files and an empty one', () => {
    expect(sniffFormat(Uint8Array.of(0xff, 0xf1, 0x50, 0x80))).toBeNull();
    expect(sniffFormat(bytes('RIFF1234AVI LIST'))).toBeNull();
    expect(sniffFormat(bytes('fLaC'))).toBeNull();
    expect(sniffFormat(new Uint8Array())).toBeNull();
  });
});

describe('soundProblem', () => {
  const good = { bytes: 120_000, durationMs: 12_000, format: 'm4a' as const };

  it('takes up to 30 seconds and 500 KB', () => {
    expect(soundProblem(good)).toBeNull();
    expect(soundProblem({ ...good, durationMs: 30_400, bytes: SOUND_MAX_BYTES })).toBeNull();
  });

  it('says what is wrong', () => {
    expect(soundProblem({ ...good, durationMs: 31_000 })).toBe('tooLong');
    expect(soundProblem({ ...good, bytes: SOUND_MAX_BYTES + 1 })).toBe('tooBig');
    expect(soundProblem({ ...good, durationMs: 100 })).toBe('tooShort');
    expect(soundProblem({ ...good, format: null })).toBe('type');
  });

  it('names the length of a sound that is too long and too big', () => {
    expect(soundProblem({ ...good, durationMs: 90_000, bytes: 2_000_000 })).toBe('tooLong');
  });
});

describe('ids and paths', () => {
  it('go into a message and back, and leave built-in sounds alone', () => {
    expect(ownSoundId(ownSoundItem(ID))).toBe(ID);
    expect(ownSoundId('kiss')).toBeNull();
    expect(ownSoundId('u/../x')).toBeNull();
  });

  it('fit the rule of messages.item_id', () => {
    expect(ownSoundItem(ID)).toMatch(/^[a-z0-9_-]+(\/[a-z0-9_-]+)?$/);
  });

  it('are <space>/<id>.<format>, as the storage policy expects', () => {
    expect(soundPath('s', 'x', 'mp3')).toBe('s/x.mp3');
  });
});

describe('name and picture', () => {
  it('keeps a name on one line and within its length', () => {
    expect(cleanName('  your \n laugh ')).toBe('your laugh');
    expect(cleanName('   ')).toBe('');
    expect(cleanName('a'.repeat(50))).toHaveLength(SOUND_NAME_MAX);
  });

  it('uses ids the database accepts, and a note for one it does not know', () => {
    for (const id of SOUND_ICON_IDS) expect(id).toMatch(/^[a-z][a-z-]{0,19}$/);
    expect(soundIcon('heart')).toBe('heart');
    expect(soundIcon('from-a-newer-app')).toBe('music-note');
    expect(soundIcon('constructor')).toBe('music-note');
  });
});

describe('steps', () => {
  it('go back one screen at a time', () => {
    expect(
      (['icon', 'name', 'listen', 'record', 'start', 'done'] as const).map(stepBefore),
    ).toEqual(['name', 'listen', 'start', 'start', null, null]);
  });
});
