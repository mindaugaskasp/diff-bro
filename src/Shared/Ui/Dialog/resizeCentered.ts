import type { RESIZE_GRIPS } from './resizeGrips'

export type ResizeGrip = (typeof RESIZE_GRIPS)[number]

export interface DialogSize {
  readonly width: number
  readonly height: number
}

export interface Drag {
  readonly grip: ResizeGrip
  readonly start: DialogSize
  // How far the cursor has moved from where it was pressed.
  readonly moved: { readonly x: number; readonly y: number }
  readonly min: DialogSize
  readonly max: DialogSize
}

const clamp = (size: number, least: number, most: number): number =>
  Math.round(Math.min(Math.max(size, least), most))

// Which way a grip pulls one dimension: out, in, or not at all.
function pullOf(grip: ResizeGrip, outward: string, inward: string): number {
  if (grip.includes(outward)) return 1
  return grip.includes(inward) ? -1 : 0
}

// A centred dialog grows about its centre, so the cursor's movement counts
// double on the grip's axis: that keeps the dragged edge under the cursor.
export function resizeCentered(drag: Drag): DialogSize {
  const width = drag.start.width + 2 * drag.moved.x * pullOf(drag.grip, 'e', 'w')
  const height = drag.start.height + 2 * drag.moved.y * pullOf(drag.grip, 's', 'n')
  return {
    width: clamp(width, drag.min.width, drag.max.width),
    height: clamp(height, drag.min.height, drag.max.height)
  }
}
