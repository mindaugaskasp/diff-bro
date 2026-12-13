import { type Ref, onBeforeUnmount, ref } from 'vue'

interface EdgeDrag {
  readonly width: Ref<number>
  // The width a drag of so many pixels from where it began asks for.
  readonly widthAfter: (from: number, moved: number) => number
  // Written on release, not per frame: a drag is one decision.
  readonly keep: () => void
}

interface PointerAt {
  readonly clientX: number
  readonly preventDefault?: () => void
}

export interface EdgeDragging {
  readonly resizing: Ref<boolean>
  start: (pressed: PointerAt) => void
  drag: (moved: PointerAt) => void
  end: () => void
}

// Drag-to-widen from a grip on a panel's edge. The listeners go on the
// window: the grip moves with the drag, so one bound to it loses the
// pointer and stops short of where it was let go.
export function useEdgeDrag({ width, widthAfter, keep }: EdgeDrag): EdgeDragging {
  const resizing = ref(false)
  const origin = { width: 0, pointer: 0 }
  const drag = (moved: PointerAt): void => {
    Object.assign(width, { value: widthAfter(origin.width, moved.clientX - origin.pointer) })
  }
  function end(): void {
    if (!resizing.value) return
    resizing.value = false
    window.removeEventListener('pointermove', drag)
    window.removeEventListener('pointerup', end)
    keep()
  }
  // The grip lies over draggable rows: without this the native drag's
  // pointercancel ends the resize two moves in.
  const start = (pressed: PointerAt): void => {
    pressed.preventDefault?.()
    resizing.value = true
    Object.assign(origin, { width: width.value, pointer: pressed.clientX })
    window.addEventListener('pointermove', drag)
    window.addEventListener('pointerup', end)
  }
  onBeforeUnmount(end)
  return { resizing, start, drag, end }
}
