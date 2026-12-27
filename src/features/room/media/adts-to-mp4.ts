/**
 * V10-1: voice notes are recorded as raw ADTS AAC (see `use-voice-note.ts`), which has no index,
 * so Android's player cannot seek in it and every jump starts over. This wraps the same AAC
 * frames in an MP4, whose sample table says where each one is. Nothing is re-encoded.
 */

/** Samples of sound in one AAC frame. */
const FRAME_SAMPLES = 1024;
const RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350,
];

type Aac = {
  /** 2 is AAC-LC. */
  objectType: number;
  rateIndex: number;
  channels: number;
  /** Where each frame's sound starts in the file, and how long it is, headers left out. */
  frames: { at: number; size: number }[];
};

/** Null when this is not ADTS (a real MP4, say). A half-written last frame is dropped. */
function parse(bytes: Uint8Array): Aac | null {
  const frames: Aac['frames'] = [];
  let format: Omit<Aac, 'frames'> | null = null;
  let at = 0;
  while (at + 7 <= bytes.length) {
    // Twelve set bits, then the version bit and two zero layer bits.
    if (bytes[at] !== 0xff || (bytes[at + 1] & 0xf6) !== 0xf0) break;
    const header = bytes[at + 1] & 1 ? 7 : 9;
    const length = ((bytes[at + 3] & 3) << 11) | (bytes[at + 4] << 3) | (bytes[at + 5] >> 5);
    // More than one block in a frame is not something Android writes.
    if (length <= header || at + length > bytes.length || bytes[at + 6] & 3) break;
    format ??= {
      objectType: (bytes[at + 2] >> 6) + 1,
      rateIndex: (bytes[at + 2] >> 2) & 15,
      channels: ((bytes[at + 2] & 1) << 2) | (bytes[at + 3] >> 6),
    };
    frames.push({ at: at + header, size: length - header });
    at += length;
  }
  if (!format || !RATES[format.rateIndex]) return null;
  return { ...format, frames };
}

type Part = number[] | Uint8Array;

const u16 = (value: number) => [(value >>> 8) & 255, value & 255];
const u32 = (value: number) => [...u16(value >>> 16), ...u16(value & 0xffff)];
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));
const zeros = (count: number) => new Array<number>(count).fill(0);
/** The identity matrix, as `tkhd` and `mvhd` want it. */
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);

function join(parts: Part[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function box(type: string, ...parts: Part[]): Uint8Array {
  const body = join(parts);
  return join([u32(body.length + 8), ascii(type), body]);
}

/** A box that starts with its version (0) and flags. */
const full = (type: string, flags: number, ...parts: Part[]) => box(type, u32(flags), ...parts);

/** An MPEG-4 descriptor; all of these are far under the 128 bytes one length byte can say. */
const descriptor = (tag: number, body: number[]) => [tag, body.length, ...body];

function esds({ objectType, rateIndex, channels }: Aac) {
  const config = (objectType << 11) | (rateIndex << 7) | (channels << 3);
  const decoder = [
    0x40, // AAC
    0x15, // an audio stream
    ...zeros(11), // buffer size and bit rates: not known, not needed
    ...descriptor(5, u16(config)),
  ];
  return full(
    'esds',
    0,
    descriptor(3, [...u16(1), 0, ...descriptor(4, decoder), ...descriptor(6, [2])]),
  );
}

/** Everything about the sound but the sound. `dataAt` is where the first frame will be. */
function movie(aac: Aac, dataAt: number): Uint8Array {
  const rate = RATES[aac.rateIndex];
  const count = aac.frames.length;
  const duration = count * FRAME_SAMPLES;
  const sizes = join(aac.frames.map((frame) => u32(frame.size)));
  const table = box(
    'stbl',
    full(
      'stsd',
      0,
      u32(1),
      box(
        'mp4a',
        zeros(6),
        u16(1),
        zeros(8),
        u16(aac.channels),
        u16(16),
        zeros(4),
        u16(rate & 0xffff),
        u16(0),
        esds(aac),
      ),
    ),
    full('stts', 0, u32(1), u32(count), u32(FRAME_SAMPLES)),
    // One chunk holds every frame.
    full('stsc', 0, u32(1), u32(1), u32(count), u32(1)),
    full('stsz', 0, u32(0), u32(count), sizes),
    full('stco', 0, u32(1), u32(dataAt)),
  );
  const media = box(
    'mdia',
    full('mdhd', 0, zeros(8), u32(rate), u32(duration), u16(0x55c4), u16(0)),
    full('hdlr', 0, zeros(4), ascii('soun'), zeros(13)),
    box(
      'minf',
      full('smhd', 0, zeros(4)),
      box('dinf', full('dref', 0, u32(1), full('url ', 1))),
      table,
    ),
  );
  return box(
    'moov',
    // Times are counted in samples throughout, so one timescale serves every box.
    full(
      'mvhd',
      0,
      zeros(8),
      u32(rate),
      u32(duration),
      u32(0x10000),
      u16(0x100),
      zeros(10),
      MATRIX,
      zeros(24),
      u32(2),
    ),
    box(
      'trak',
      full(
        'tkhd',
        3,
        zeros(8),
        u32(1),
        zeros(4),
        u32(duration),
        zeros(12),
        u16(0x100),
        zeros(2),
        MATRIX,
        zeros(8),
      ),
      media,
    ),
  );
}

/** The same sound as an MP4 the player can seek in; null when `bytes` is not ADTS. */
export function adtsToMp4(bytes: Uint8Array): Uint8Array | null {
  const aac = parse(bytes);
  if (!aac) return null;
  const type = box('ftyp', ascii('M4A '), u32(0), ascii('M4A mp42isom'));
  // The index is as long whatever it points at, so it is measured first.
  const dataAt = type.length + movie(aac, 0).length + 8;
  const sound = aac.frames.map(({ at, size }) => bytes.subarray(at, at + size));
  return join([type, movie(aac, dataAt), box('mdat', ...sound)]);
}
