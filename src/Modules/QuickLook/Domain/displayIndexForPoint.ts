import type { Area, Display, Point } from './Geometry'

const isWithin = (bounds: Area, point: Point): boolean =>
  point.x >= bounds.x &&
  point.x < bounds.x + bounds.width &&
  point.y >= bounds.y &&
  point.y < bounds.y + bounds.height

// Which display a point is on; -1 for none.
export function displayIndexForPoint(
  displays: readonly Display[] | null | undefined,
  point: Point | null | undefined
): number {
  return point ? (displays ?? []).findIndex((display) => isWithin(display.bounds, point)) : -1
}
