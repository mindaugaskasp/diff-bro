import { type ComputedRef, type Ref, computed, ref } from 'vue'

const SCALE_MIN = 0.2
const SCALE_MAX = 8
const MAX_WHEEL_STEP = 0.25

interface Wheel {
  readonly deltaY: number
  readonly ['ctrlKey']: boolean
  preventDefault: () => void
}

interface Pointer {
  readonly clientX: number
  readonly clientY: number
}

export interface ZoomPan {
  readonly scale: Ref<number>
  readonly offsetX: Ref<number>
  readonly offsetY: Ref<number>
  readonly percent: ComputedRef<number>
  zoom: (factor: number) => void
  fit: () => void
  onWheel: (wheel: Wheel) => void
  onDown: (pointer: Pointer) => void
  onMove: (pointer: Pointer) => void
  onUp: () => void
}

// How far one wheel event zooms. It goes by how far the wheel turned: a
// fixed step made a pinch, which fires dozens of small events, race across
// the whole range. A pinch arrives as a wheel with the control key down
// and much smaller turns. It is capped so that one flick cannot race
// either.
const wheelStep = (wheel: Wheel): number =>
  Math.min(MAX_WHEEL_STEP, Math.abs(wheel.deltaY) * (wheel.ctrlKey ? 0.01 : 0.002))

type Pan = Pick<ZoomPan, 'onDown' | 'onMove' | 'onUp'>

// Dragging pans, from where the pointer went down.
function panOf(offset: () => Pointer, moveTo: (clientX: number, clientY: number) => void): Pan {
  let origin: Pointer | null = null
  return {
    onDown: (pointer): void => {
      const { clientX, clientY } = offset()
      origin = { clientX: pointer.clientX - clientX, clientY: pointer.clientY - clientY }
    },
    onMove: (pointer): void => {
      if (origin) moveTo(pointer.clientX - origin.clientX, pointer.clientY - origin.clientY)
    },
    onUp: (): void => {
      origin = null
    }
  }
}

// Zoom by buttons, wheel or pinch, and pan by dragging, for a diagram's
// stage. Any wheel zooms: panning is a drag, so the stage has no use for
// the wheel as a scroll.
export function useZoomPan(): ZoomPan {
  const [scale, offsetX, offsetY] = [ref(1), ref(0), ref(0)]
  const zoom = (factor: number): void => {
    scale.value = Math.min(SCALE_MAX, Math.max(SCALE_MIN, scale.value * factor))
  }
  const fit = (): void => {
    ;[scale.value, offsetX.value, offsetY.value] = [1, 0, 0]
  }
  const onWheel = (wheel: Wheel): void => {
    wheel.preventDefault()
    const step = wheelStep(wheel)
    zoom(wheel.deltaY < 0 ? 1 + step : 1 / (1 + step))
  }
  const percent = computed(() => Math.round(scale.value * 100))
  const pan = panOf(
    () => ({ clientX: offsetX.value, clientY: offsetY.value }),
    (clientX, clientY) => {
      ;[offsetX.value, offsetY.value] = [clientX, clientY]
    }
  )
  return { scale, offsetX, offsetY, percent, zoom, fit, onWheel, ...pan }
}
