/**
 * MA3-322 (V10-17): the pictures of the envelope and how they are laid out, in the units of
 * scripts/envelope/painter.js. Every layer fills the same frame around the envelope's body.
 */
export const ENVELOPE_ART = {
  closed: require('../../../../assets/envelope/envelope-closed.webp'),
  open: require('../../../../assets/envelope/envelope-open.webp'),
  back: require('../../../../assets/envelope/envelope-back.webp'),
  flapUp: require('../../../../assets/envelope/envelope-flap-up.webp'),
  inside: require('../../../../assets/envelope/envelope-inside.webp'),
  letter: require('../../../../assets/envelope/envelope-letter.webp'),
  pocket: require('../../../../assets/envelope/envelope-pocket.webp'),
  flap: require('../../../../assets/envelope/envelope-flap.webp'),
  seal: require('../../../../assets/envelope/envelope-seal.webp'),
} as const;

export const BODY = { width: 720, height: 460 } as const;
export const FRAME = { x: -24, y: -270, width: 768, height: 770 } as const;
/** How far the lifted flap stands above the body. */
const OVERHANG = 250;
/** Where the seal sits down the body. */
export const SEAL_AT = 0.58;
/** How far the letter climbs as it comes out: its bottom edge stays inside. */
export const LETTER_RISE = 200;

export const bodyHeight = (width: number) => (width * BODY.height) / BODY.width;

/** The room an envelope of this width needs above it once its flap is up. */
export const flapRoom = (width: number) => (width * OVERHANG) / BODY.width;

/** Where a layer goes, for a body of `width` at the top left of its parent. */
export function frameStyle(width: number) {
  const unit = width / BODY.width;
  return {
    position: 'absolute',
    left: FRAME.x * unit,
    top: FRAME.y * unit,
    width: FRAME.width * unit,
    height: FRAME.height * unit,
  } as const;
}

/** The fold the flap turns about, inside a layer of a body of `width`. */
export function hinge(width: number): [number, number, number] {
  const unit = width / BODY.width;
  return [(FRAME.width / 2) * unit, -FRAME.y * unit, 0];
}
