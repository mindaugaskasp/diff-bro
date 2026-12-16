import type { CardSize } from './CardSize'
import type { Size } from './Geometry'

// Heights as the stylesheets draw them: change one there, change it here.
const RIM = 2
const HEAD = 68
const RESULTS_PADDING = 12
const ROW = 40
const FOOT = 34

// Always the full card's width: a tool or the sheet then only grows it down.
export function cardPixels(size: CardSize, full: Size): Size {
  if (size.kind === 'full') return full
  const rows = size.kind === 'fit' ? RESULTS_PADDING + size.rows * ROW + FOOT : 0
  return { width: full.width, height: Math.min(full.height, RIM + HEAD + rows) }
}
