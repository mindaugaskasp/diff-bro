import type { ScreenRect } from '../Domain/CoachMark/ScreenRect'

const hasSize = (box: DOMRect): boolean => box.width > 0 && box.height > 0
const isInWindow = (box: DOMRect): boolean =>
  box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth

// The target's box; null where it is missing, off screen or covered: a
// dialog over it answers the hit test instead.
export function measureTarget(selector: string): ScreenRect | null {
  const target = document.querySelector(selector)
  if (!target) return null
  const box = target.getBoundingClientRect()
  if (!hasSize(box) || !isInWindow(box)) return null
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
  return hit && target.contains(hit)
    ? { x: box.left, y: box.top, w: box.width, h: box.height }
    : null
}
