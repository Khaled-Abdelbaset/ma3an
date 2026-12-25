/** The sizes of the recording's thin bars, in dp. Pure, so they can be tested. */
export const BAR_WIDTH = 2.5;
/** From one bar to the next. */
export const BAR_PITCH = 4.5;
export const WAVE_HEIGHT = 32;

/**
 * The height of a loudness of 0 to 100. Squared, so room noise stays a dot and a voice stands
 * out from it.
 */
export function barHeight(level: number): number {
  const share = Math.min(1, Math.max(0, level / 100));
  return BAR_WIDTH + share * share * (WAVE_HEIGHT - BAR_WIDTH);
}

/** How many bars fill a width. */
export function barsFor(width: number): number {
  return Math.max(0, Math.floor((width + BAR_PITCH - BAR_WIDTH) / BAR_PITCH));
}

/**
 * The bars on screen while recording, oldest first, the newest last. `index` never changes for a
 * sample, so a bar is drawn once and only slides; before the first sample it is negative and quiet.
 */
export function liveBars(levels: number[], slots: number): { index: number; level: number }[] {
  return Array.from({ length: slots }, (_, i) => {
    const index = levels.length - slots + i;
    return { index, level: levels[index] ?? 0 };
  });
}
