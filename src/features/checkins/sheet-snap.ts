/**
 * Pure rules of the draggable habit sheet on the space screen (R12, #35). Positions are
 * "visible heights" in dp: how much of the sheet shows above the bottom edge of the screen.
 */

export type SnapName = 'collapsed' | 'mid' | 'full';

export type SnapPoints = Record<SnapName, number>;

const COLLAPSED_RATIO = 0.1;
const MID_RATIO = 0.66;
/** The top area (name, faces, streak, 7-day strip) must stay visible at the middle stop. */
const MIN_TOP_GAP = 8;

/**
 * Heights for the three stops. `mid` is two thirds of the screen, but never so tall that it
 * would cover the top area (`topHeight`, measured); `full` stops under the top bar.
 */
export function snapPoints(screenHeight: number, topBarBottom: number, topHeight = 0): SnapPoints {
  const full = Math.max(0, screenHeight - topBarBottom);
  const collapsed = Math.round(screenHeight * COLLAPSED_RATIO);
  const wanted = Math.round(screenHeight * MID_RATIO);
  const room = screenHeight - topHeight - MIN_TOP_GAP;
  const mid = Math.min(wanted, Math.max(collapsed, room), full);
  return { collapsed: Math.min(collapsed, mid), mid, full };
}

const ORDER: SnapName[] = ['collapsed', 'mid', 'full'];

/**
 * Where a drag ends. `height` is the visible height when the finger lifts, `velocity` the
 * vertical speed in dp/ms (positive = moving down, like a PanResponder's `vy`). A fast fling
 * moves one stop in its direction; a slow release goes to the closest stop.
 */
export function settleSnap(
  height: number,
  velocity: number,
  points: SnapPoints,
  from: SnapName,
): SnapName {
  const FLING = 0.8;
  if (Math.abs(velocity) >= FLING) {
    const index = ORDER.indexOf(from);
    const next = velocity > 0 ? index - 1 : index + 1;
    return ORDER[Math.min(ORDER.length - 1, Math.max(0, next))];
  }
  let best: SnapName = 'collapsed';
  for (const name of ORDER) {
    if (Math.abs(points[name] - height) < Math.abs(points[best] - height)) best = name;
  }
  return best;
}

/** Visible height while dragging: follows the finger, resists past the two ends. */
export function dragHeight(start: number, dy: number, points: SnapPoints): number {
  const raw = start - dy;
  const min = points.collapsed;
  const max = points.full;
  if (raw < min) return min - (min - raw) * 0.25;
  if (raw > max) return max + (raw - max) * 0.25;
  return raw;
}

/**
 * Should the sheet (not its list) take this vertical drag? Below the full stop it always does.
 * At the full stop the list owns the drag, except a downward drag with the list already at its
 * top, which collapses the sheet. That keeps one scroll and no fight between the two.
 */
export function sheetOwnsDrag(snap: SnapName, dy: number, listOffset: number): boolean {
  if (snap !== 'full') return true;
  return dy > 0 && listOffset <= 0;
}

/** Tapping the handle: closed opens to the middle, anything else closes. */
export function nextOnTap(snap: SnapName): SnapName {
  return snap === 'collapsed' ? 'mid' : 'collapsed';
}
