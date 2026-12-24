/**
 * The size the fold opens to. A layout of 0 is not a size: a fold closed both ways leaves its
 * content no room, and Android then reports the content as 0 high. Taking that would drop the
 * fold's own height, measure the content again and go round for ever, so it keeps the last one.
 */
export function foldSize(last: number, measured: number): number {
  return measured > 0 ? measured : last;
}
