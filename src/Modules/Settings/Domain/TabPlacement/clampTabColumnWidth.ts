import { clampNumber } from '../Limit/clampNumber'

const DEFAULT_WIDTH = 200
const MIN_WIDTH = 160
const MAX_WIDTH = 360

// The tab column's width in pixels, kept where a name still reads and the
// comparison still has room; anything that is no number is the default.
export function clampTabColumnWidth(stated: unknown): number {
  if (stated === null) return DEFAULT_WIDTH
  return Math.round(clampNumber(stated, DEFAULT_WIDTH, MIN_WIDTH, MAX_WIDTH))
}
