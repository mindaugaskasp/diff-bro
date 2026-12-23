import {
  type ComputedRef,
  type Ref,
  type StyleValue,
  computed,
  onScopeDispose,
  reactive
} from 'vue'
import { type ResizeGrip, resizeCentered } from './resizeCentered'
import type { DialogSize } from './DialogSize'

export interface DialogResizing {
  readonly panel: Readonly<Ref<HTMLElement | null>>
  // The CSS width used until the first drag.
  readonly width?: string | null | undefined
  // A size remembered from an earlier drag.
  readonly initial?: DialogSize | null | undefined
  readonly min?: DialogSize | undefined
  readonly isMaximized?: (() => boolean) | undefined
  readonly onResize: (size: DialogSize) => void
}

export interface DialogResize {
  readonly style: ComputedRef<StyleValue>
  readonly beginResize: (grip: ResizeGrip, pressed: PointerEvent) => void
}

interface Held {
  width?: number
  height?: number
}

// The persisted number stays sane; the dialog's CSS maximum caps it as well.
const MAX_FRACTION = 0.94
const DEFAULT_MIN: DialogSize = { width: 320, height: 240 }
const MAXIMIZED: StyleValue = { width: '100vw', height: '100vh' }

const pixels = (size: number | undefined): string | undefined =>
  size === undefined ? undefined : `${String(size)}px`

function largestSize(): DialogSize {
  return {
    width: Math.round(window.innerWidth * MAX_FRACTION),
    height: Math.round(window.innerHeight * MAX_FRACTION)
  }
}

const NO_DRAG = (): void => undefined

// Follows the pointer until it is released, then reports the size once. What
// it returns lets go early, reporting nothing.
function followDrag(
  held: Held,
  drag: Omit<Parameters<typeof resizeCentered>[0], 'moved'> & { readonly from: PointerEvent },
  onResize: DialogResizing['onResize']
): () => void {
  const { from, ...fixed } = drag
  const onMove = (moved: PointerEvent): void => {
    const offset = { x: moved.clientX - from.clientX, y: moved.clientY - from.clientY }
    Object.assign(held, resizeCentered({ ...fixed, moved: offset }))
  }
  const letGo = (): void => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }
  function onUp(): void {
    letGo()
    onResize({
      width: held.width ?? drag.start.width,
      height: held.height ?? drag.start.height
    })
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  return letGo
}

// Drives a centred dialog's edge and corner resize. With no size yet, the CSS
// default applies until the first drag.
export function useDialogResize(resizing: DialogResizing): DialogResize {
  const held = reactive<Held>({ ...resizing.initial })
  const style = computed<StyleValue>(() =>
    resizing.isMaximized?.() === true
      ? MAXIMIZED
      : { width: pixels(held.width) ?? resizing.width ?? undefined, height: pixels(held.height) }
  )
  let letGo = NO_DRAG
  onScopeDispose(() => {
    letGo()
  }, true)
  const beginResize = (grip: ResizeGrip, pressed: PointerEvent): void => {
    const panel = resizing.panel.value
    if (!panel) return
    pressed.preventDefault()
    pressed.stopPropagation()
    const start = { width: panel.offsetWidth, height: panel.offsetHeight }
    const limits = { min: resizing.min ?? DEFAULT_MIN, max: largestSize() }
    letGo = followDrag(held, { grip, start, from: pressed, ...limits }, resizing.onResize)
  }
  return { style, beginResize }
}
