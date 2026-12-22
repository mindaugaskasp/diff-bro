import { displayIndexForPoint } from './displayIndexForPoint'
import type { Display } from './Display'
import type { Point } from './Point'

// The display a point is on, else the first, else none.
export function displayForPoint<TDisplay extends Display>(
  displays: readonly TDisplay[] | null | undefined,
  point: Point | null | undefined
): TDisplay | null {
  const shown = displays ?? []
  return shown[Math.max(0, displayIndexForPoint(shown, point))] ?? null
}
