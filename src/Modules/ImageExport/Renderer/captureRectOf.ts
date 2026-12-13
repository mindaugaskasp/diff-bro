import type { Rect } from '../Domain/Rect'
import type { CapturePage } from './CapturePage'
import { measureOf } from './measureOf'
import { regionNode } from './regionNode'

// One a drawn line: the editor's own, a streamed row, a line of a
// snippet, or the figure of a diagram, which stands for all of them.
const LINE_SELECTOR = '.view-line, .srow, .syn-line, .shot-figure'
// Room under the last line, and a least height so that a view of one line
// is still a picture.
const BOTTOM_PAD = 14
const MIN_HEIGHT = 160

const isListLike = (held: unknown): held is ArrayLike<unknown> =>
  typeof held === 'object' && held !== null && 'length' in held

function linesIn(node: unknown): unknown[] {
  // What is measured is an object already.
  const find: unknown = Reflect.get(Object(node), 'querySelectorAll')
  if (typeof find !== 'function') return []
  const found: unknown = Reflect.apply(find, node, [LINE_SELECTOR])
  return isListLike(found) ? Array.from(found) : []
}

// The bottom of the lowest line drawn. A pane is as tall as its panel
// whatever it shows, so without this a change of six lines is a picture
// of a page that is mostly empty.
function lastLineBottom(node: unknown): number {
  const bottoms = linesIn(node).map((line) => {
    const box = measureOf(line)
    return box && box.height > 0 ? box.bottom : 0
  })
  return Math.max(0, ...bottoms)
}

// The part of the page to photograph, in whole pixels, cut to what is
// drawn in it; null where nothing is on screen to take.
export function captureRectOf(page: CapturePage = document): Rect | null {
  const node = regionNode(page)
  const box = measureOf(node)
  if (!box || box.width === 0 || box.height === 0) return null
  const bottom = lastLineBottom(node)
  const used = bottom > 0 ? Math.min(box.height, bottom - box.top + BOTTOM_PAD) : box.height
  return {
    x: Math.round(box.left),
    y: Math.round(box.top),
    width: Math.round(box.width),
    height: Math.round(Math.max(MIN_HEIGHT, used))
  }
}
