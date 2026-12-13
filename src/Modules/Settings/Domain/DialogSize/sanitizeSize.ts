import { clampNumber } from '../Limit/clampNumber'

// The ends a remembered size is kept between, so that an old file cannot
// bring back an absurd box.
const MIN_SIZE = { width: 320, height: 240 }
const MAX_SIZE = { width: 3000, height: 3000 }

export interface DialogSize {
  readonly width: number
  readonly height: number
}

const sideOf = (size: object, side: 'width' | 'height'): number | null =>
  clampNumber(Reflect.get(size, side) ?? Number.NaN, null, MIN_SIZE[side], MAX_SIZE[side])

// The size a dialog was left at, each side put back in range; null where
// a side is no number.
export function sanitizeSize(size: unknown): DialogSize | null {
  if (typeof size !== 'object' || size === null) return null
  const [width, height] = [sideOf(size, 'width'), sideOf(size, 'height')]
  return width === null || height === null ? null : { width, height }
}
