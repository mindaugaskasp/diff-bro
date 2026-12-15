import { MIN_CAPTURE_SIDE } from './minCaptureSide'

// The heights of the shots that cover a length a pane at a time. Main
// refuses a side under the least a picture may be, and one refused strip
// fails the whole picture, so a last shot too short takes what it lacks
// from the one before it.
export function sliceHeights(total: number, viewportHeight: number): number[] {
  const heights: number[] = []
  for (let covered = 0; covered < total; covered += viewportHeight) {
    heights.push(Math.min(viewportHeight, total - covered))
  }
  const [beforeLast = 0, last = 0] = heights.slice(-2)
  const lacking = MIN_CAPTURE_SIDE - last
  if (heights.length < 2 || lacking <= 0) return heights
  return [...heights.slice(0, -2), beforeLast - lacking, last + lacking]
}
