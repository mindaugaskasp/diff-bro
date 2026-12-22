import type { Rect } from './Rect'
import type { Size } from './Size'

// A rect of one size centred in a viewport, on whole pixels.
export function centeredRect(size: Size, viewport: Size): Rect {
  const left = Math.round((viewport.width - size.width) / 2)
  const top = Math.round((viewport.height - size.height) / 2)
  return { left, top, width: size.width, height: size.height }
}
