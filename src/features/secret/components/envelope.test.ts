/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { BODY, FRAME, bodyHeight, flapRoom, frameStyle, hinge } from './envelope-art';

const nodeFs = require('fs') as {
  readdirSync(path: string): string[];
  readFileSync(path: string): {
    toString(encoding: string, from: number, to: number): string;
    readUIntLE(at: number, bytes: number): number;
    readUInt16LE(at: number): number;
  };
};
const folder = `${process.cwd()}/assets/envelope`;

/** The width and height written in a WebP file (the extended or the lossy kind). */
function sizeOf(file: string) {
  const data = nodeFs.readFileSync(`${folder}/${file}`);
  return data.toString('ascii', 12, 16) === 'VP8X'
    ? [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]
    : [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
}

describe('the envelope', () => {
  it('has every layer drawn in the same frame, so they stack', () => {
    const layers = nodeFs.readdirSync(folder).filter((file) => file !== 'envelope-seal.webp');
    expect(layers).toHaveLength(8);
    for (const file of layers) expect(sizeOf(file)).toEqual([FRAME.width, FRAME.height]);
  });

  it('puts its body at the top left of its place, whatever the width', () => {
    const width = BODY.width / 4;
    const frame = frameStyle(width);
    expect(frame.left).toBe(FRAME.x / 4);
    expect(frame.top).toBe(FRAME.y / 4);
    expect(bodyHeight(width)).toBe(BODY.height / 4);
    // The flap turns about the body's top edge, and its room is inside the frame.
    expect(frame.top + hinge(width)[1]).toBeCloseTo(0);
    expect(flapRoom(width)).toBeLessThanOrEqual(-frame.top);
  });
});
