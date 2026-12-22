import { onScopeDispose, reactive } from 'vue'
import { centeredRect } from '../../Domain/Resize/centeredRect'
import type { Rect } from '../../Domain/Resize/Rect'
import { type CornerDrag, resizeRect } from '../../Domain/Resize/resizeRect'
import type { Size } from '../../Domain/Resize/Size'

// Kept between the panel and the edge of the window.
const MARGIN = 8

interface PointerDown {
  readonly clientX: number
  readonly clientY: number
  preventDefault: () => void
  stopPropagation: () => void
}

export interface ResizablePanel {
  readonly rect: Rect
  setCentered: (width: number, height: number) => void
  beginResize: (corner: CornerDrag['corner'], pointer: PointerDown) => void
}

const windowBounds = (): CornerDrag['bounds'] => ({
  minX: MARGIN,
  minY: MARGIN,
  maxX: window.innerWidth - MARGIN,
  maxY: window.innerHeight - MARGIN
})

const NO_DRAG = (): void => undefined

// The pointer is followed until it is let go, or until what is returned is called.
function followPointer(onMove: (pointer: PointerEvent) => void): () => void {
  const stop = (): void => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', stop)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', stop)
  return stop
}

// A panel dragged from any corner, kept inside the window.
export function useResizable({ min }: { min: Size }): ResizablePanel {
  const rect = reactive({ left: 0, top: 0, width: 0, height: 0 })
  const setCentered = (width: number, height: number): void => {
    const viewport = { width: window.innerWidth, height: window.innerHeight }
    const size = {
      width: Math.min(width, viewport.width - 2 * MARGIN),
      height: Math.min(height, viewport.height - 2 * MARGIN)
    }
    Object.assign(rect, centeredRect(size, viewport))
  }
  let letGo = NO_DRAG
  onScopeDispose(() => {
    letGo()
  }, true)
  // The opposite corner stays, so where the drag began is kept once.
  const beginResize = (corner: CornerDrag['corner'], pointer: PointerDown): void => {
    pointer.preventDefault()
    pointer.stopPropagation()
    const start = { rect: { ...rect }, corner, min, bounds: windowBounds() }
    letGo = followPointer((moved) => {
      const [deltaX, deltaY] = [moved.clientX - pointer.clientX, moved.clientY - pointer.clientY]
      Object.assign(rect, resizeRect({ ...start, deltaX, deltaY }))
    })
  }
  return { rect, setCentered, beginResize }
}
