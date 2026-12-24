export const MAX_ZOOM = 4;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(1, zoom));
}

/** How far a zoomed picture may be dragged: never past its own edge. */
export function clampPan(offset: number, zoom: number, side: number): number {
  const limit = (side * (zoom - 1)) / 2;
  return Math.min(limit, Math.max(-limit, offset)) + 0;
}
