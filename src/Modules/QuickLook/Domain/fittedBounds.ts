import type { Area, Size } from './Geometry'

export function fittedBounds(current: Area, size: Size): Area {
  return {
    x: current.x + Math.round((current.width - size.width) / 2),
    y: current.y,
    width: size.width,
    height: size.height
  }
}
