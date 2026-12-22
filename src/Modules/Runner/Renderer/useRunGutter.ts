import { type Ref, onBeforeUnmount, ref, watch } from 'vue'
import type { LineRange } from '../Domain/Line/LineRange'
import { type GutterSpot, gutterSpot } from './gutterSpot'
import type { GutterEditor } from './GutterEditor'
import type { Hover } from './Hover'

const LEAVE_GRACE_MS = 120

export interface GutterOptions {
  // The editor, once created.
  readonly editorInstance: () => GutterEditor | null
  readonly lineHeightOf: (editor: GutterEditor) => number
  readonly ready: Ref<boolean>
  readonly runnableLines: Ref<ReadonlySet<number>>
  readonly lineRangeFor: (line: number) => LineRange | null
  readonly startLine: (line: number) => void
}

export interface RunGutter {
  readonly spot: Ref<GutterSpot | null>
  readonly enter: () => void
  readonly leave: () => void
  readonly press: () => void
}

interface Pointer {
  readonly spot: Ref<GutterSpot | null>
  readonly move: (event: Hover) => void
  readonly leaveEditor: () => void
  readonly hide: () => void
  readonly cancel: () => void
  readonly setOnButton: (isOn: boolean) => void
}

function spotAt(options: GutterOptions, line: number | undefined): GutterSpot | null {
  const editor = options.editorInstance()
  if (!editor || line === undefined || !options.runnableLines.value.has(line)) return null
  const range = options.lineRangeFor(line)
  if (range === null) return null
  return gutterSpot(editor, { line, range, height: options.lineHeightOf(editor) })
}

// A moment's grace, so the pointer can cross from the line onto the button.
function graceTimer(): { start: (onExpired: () => void) => void; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null
  const cancel = (): void => {
    if (timer !== null) clearTimeout(timer)
  }
  return {
    cancel,
    start: (onExpired): void => {
      cancel()
      timer = setTimeout(onExpired, LEAVE_GRACE_MS)
    }
  }
}

// Where the pointer is: over a line that can run, on the button, or gone.
function gutterPointer(options: GutterOptions): Pointer {
  const spot = ref<GutterSpot | null>(null)
  const grace = graceTimer()
  let isOnButton = false
  const hide = (): void => {
    spot.value = null
  }
  return {
    spot,
    hide,
    cancel: grace.cancel,
    move: ({ target }): void => {
      const hovered = spotAt(options, target?.position?.lineNumber)
      if (hovered !== null || !isOnButton) spot.value = hovered
    },
    leaveEditor: (): void => {
      grace.start(() => {
        if (!isOnButton) hide()
      })
    },
    setOnButton: (isOn): void => {
      isOnButton = isOn
      if (!isOn) hide()
    }
  }
}

// Monaco's listeners, held so they can be let go when the tab goes.
function editorBinding(pointer: Pointer): {
  attach: (editor: GutterEditor | null) => void
  detach: () => void
} {
  let subscriptions: { dispose(): void }[] = []
  return {
    attach: (editor): void => {
      if (!editor) return
      subscriptions = [
        editor.onMouseMove(pointer.move),
        editor.onMouseLeave(pointer.leaveEditor),
        editor.onDidScrollChange(pointer.hide)
      ]
    },
    detach: (): void => {
      for (const subscription of subscriptions) subscription.dispose()
      subscriptions = []
      pointer.cancel()
    }
  }
}

// The play button that takes the hovered line's number while that line can run.
export function useRunGutter(options: GutterOptions): RunGutter {
  const pointer = gutterPointer(options)
  const binding = editorBinding(pointer)
  watch(
    options.ready,
    (isReady) => {
      binding.detach()
      if (isReady) binding.attach(options.editorInstance())
      else pointer.hide()
    },
    { immediate: true }
  )
  onBeforeUnmount(binding.detach)
  return {
    spot: pointer.spot,
    enter: (): void => {
      pointer.setOnButton(true)
    },
    leave: (): void => {
      pointer.setOnButton(false)
    },
    press: (): void => {
      if (pointer.spot.value) options.startLine(pointer.spot.value.line)
    }
  }
}
