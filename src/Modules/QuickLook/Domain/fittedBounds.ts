import type { Area } from './Area'
import type { Size } from './Size'
export function fittedBounds(current: Area, size: Size): Area {
  return {
    x: current.x + Math.round((current.width - size.width) / 2),
    y: current.y,
    width: size.width,
    height: size.height
  }
}
