import type { Rect } from './Rect'
import type { Size } from './Size'

export interface CornerDrag {
  // The rect as the drag began.
  readonly rect: Rect
  readonly corner: 'nw' | 'ne' | 'sw' | 'se'
  // How far the pointer has moved since.
  readonly deltaX: number
  readonly deltaY: number
  readonly min: Size
  // The edges the panel may reach.
  readonly bounds: { minX: number; minY: number; maxX: number; maxY: number }
}

const clamp = (...[asked, least, most]: [number, number, number]): number =>
  Math.min(most, Math.max(least, asked))

interface Edge {
  readonly start: number
  readonly length: number
}

interface Axis extends Edge {
  readonly delta: number
  readonly least: number
  readonly lowBound: number
  readonly highBound: number
}

// One axis of the drag. With the near edge moving, the far edge stays
// pinned; with the far edge moving, the near one does.
function draggedEdge(axis: Axis, isNearEdge: boolean): Edge {
  const far = axis.start + axis.length
  if (!isNearEdge) {
    const length = clamp(axis.length + axis.delta, axis.least, axis.highBound - axis.start)
    return { start: axis.start, length }
  }
  const start = clamp(axis.start + axis.delta, axis.lowBound, far - axis.least)
  return { start, length: far - start }
}

// A rect resized by one of its corners: the opposite corner stays where it
// is, and the rect keeps to its smallest size and inside its bounds.
export function resizeRect(drag: CornerDrag): Rect {
  const { rect, corner, min, bounds } = drag
  const across = draggedEdge(
    {
      start: rect.left,
      length: rect.width,
      delta: drag.deltaX,
      least: min.width,
      lowBound: bounds.minX,
      highBound: bounds.maxX
    },
    corner.includes('w')
  )
  const down = draggedEdge(
    {
      start: rect.top,
      length: rect.height,
      delta: drag.deltaY,
      least: min.height,
      lowBound: bounds.minY,
      highBound: bounds.maxY
    },
    corner.includes('n')
  )
  return { left: across.start, top: down.start, width: across.length, height: down.length }
}
