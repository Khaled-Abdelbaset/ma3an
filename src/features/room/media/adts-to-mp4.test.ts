import { adtsToMp4 } from './adts-to-mp4';

/** One ADTS frame as Android writes it: AAC-LC, 22050 Hz, one channel, no CRC. */
function frame(payload: number[]): number[] {
  const length = payload.length + 7;
  return [
    0xff,
    0xf1,
    (1 << 6) | (7 << 2),
    (1 << 6) | (length >> 11),
    (length >> 3) & 255,
    ((length & 7) << 5) | 0x1f,
    0xfc,
    ...payload,
  ];
}

const text = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));

/** The body of the box at the end of the path, looked for level by level. */
function find(bytes: Uint8Array, ...path: string[]): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0;
  while (at + 8 <= bytes.length) {
    const size = view.getUint32(at);
    if (text(bytes, at + 4) === path[0]) {
      const body = bytes.subarray(at + 8, at + size);
      return path.length === 1 ? body : find(body, ...path.slice(1));
    }
    at += size;
  }
  throw new Error(`no ${path[0]}`);
}

const numbers = (body: Uint8Array) => {
  const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
  return Array.from({ length: body.length >> 2 }, (_, i) => view.getUint32(i * 4));
};

const TABLE = ['moov', 'trak', 'mdia', 'minf', 'stbl'];

describe('ADTS to MP4', () => {
  const payloads = [[1, 2, 3], [4, 5, 6, 7, 8], [9]];
  const mp4 = adtsToMp4(new Uint8Array(payloads.flatMap(frame))) as Uint8Array;

  it('keeps every frame, without its header', () => {
    expect([...find(mp4, 'mdat')]).toEqual(payloads.flat());
  });

  it('says where each frame is and how long it lasts, so the player can seek', () => {
    const [, , count, ...sizes] = numbers(find(mp4, ...TABLE, 'stsz'));
    expect(count).toBe(3);
    expect(sizes).toEqual([3, 5, 1]);
    expect(numbers(find(mp4, ...TABLE, 'stts'))).toEqual([0, 1, 3, 1024]);
    const [, , dataAt] = numbers(find(mp4, ...TABLE, 'stco'));
    expect([...mp4.subarray(dataAt, dataAt + 3)]).toEqual(payloads[0]);
  });

  it('keeps the sample rate and the length', () => {
    const mdhd = numbers(find(mp4, 'moov', 'trak', 'mdia', 'mdhd'));
    expect(mdhd.slice(3, 5)).toEqual([22050, 3 * 1024]);
  });

  it('drops a half-written last frame', () => {
    const cut = [...frame([1, 2]), ...frame([3, 4, 5]).slice(0, 8)];
    const out = adtsToMp4(new Uint8Array(cut)) as Uint8Array;
    expect([...find(out, 'mdat')]).toEqual([1, 2]);
  });

  it('leaves alone what is not ADTS', () => {
    expect(adtsToMp4(mp4)).toBeNull();
    expect(adtsToMp4(new Uint8Array())).toBeNull();
    expect(adtsToMp4(new Uint8Array([0xff, 0xf1, 0x5c]))).toBeNull();
  });
});
