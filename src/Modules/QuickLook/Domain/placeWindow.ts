import type { Area } from './Area'
import type { Point } from './Point'
import type { Size } from './Size'
// How much of the free height is left above the window: a launcher sits
// a little above the middle.
const TOP_FRACTION = 0.28

const within = (...[asked, least, most]: [number, number, number]): number =>
  Math.max(least, Math.min(asked, Math.max(least, most)))

// The top left of the launcher, in whole pixels, inside the work area.
export function placeWindow(workArea: Area, size: Size): Point {
  const across = workArea.x + Math.round((workArea.width - size.width) / 2)
  const down = workArea.y + Math.round((workArea.height - size.height) * TOP_FRACTION)
  return {
    x: within(across, workArea.x, workArea.x + workArea.width - size.width),
    y: within(down, workArea.y, workArea.y + workArea.height - size.height)
  }
}
