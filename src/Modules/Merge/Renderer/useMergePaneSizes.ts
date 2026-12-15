import { type ComputedRef, type Ref, computed, onBeforeUnmount, ref } from 'vue'
import type { Persistence } from '../../../Shared/Ports/Persistence'
import { dividerAt } from '../Domain/Pane/dividerAt'
import { gridColumns } from '../Domain/Pane/gridColumns'
import { readableSplit } from '../Domain/Pane/readableSplit'

// Kept under a name of its own, as two fractions; the result's is kept under
// the word it always was.
const KEPT_AS = 'mergePanes'
const THIRD = 1 / 3

type Edge = 'ours' | 'merged'

interface Pressed {
  readonly clientX: number
  readonly currentTarget?: unknown
  readonly preventDefault?: () => void
}

interface Drag {
  readonly edge: Edge
  readonly startX: number
  readonly from: number
  readonly pair: number
  readonly rowWidth: number
}

export interface PaneSizes {
  readonly columns: ComputedRef<string>
  readonly isResizing: Ref<boolean>
  readonly start: (edge: Edge, pressed: Pressed) => void
}

const fieldOf = (held: unknown, name: string): unknown =>
  typeof held === 'object' && held !== null ? Reflect.get(held, name) : undefined

function keptSplit(persistence: Persistence): { ours: number; merged: number } {
  const kept = persistence.restore(KEPT_AS)
  const [ours, merged] = [fieldOf(kept, 'ours'), fieldOf(kept, 'result')]
  const isKept = typeof ours === 'number' && typeof merged === 'number'
  const isUsable = isKept && Number.isFinite(ours) && Number.isFinite(merged)
  return isUsable ? readableSplit(ours, merged) : { ours: THIRD, merged: THIRD }
}

function rowWidthOf(pressed: Pressed): number {
  const width = fieldOf(fieldOf(pressed.currentTarget, 'parentElement'), 'clientWidth')
  return typeof width === 'number' && width > 0 ? width : window.innerWidth
}

// The first grip moves inside ours and the result; the second inside the
// result and theirs.
function dragFrom(
  ...[edge, split, pressed]: [Edge, { ours: number; merged: number }, Pressed]
): Drag {
  const isFirst = edge === 'ours'
  const pair = isFirst ? split.ours + split.merged : 1 - split.ours
  const from = isFirst ? split.ours : split.merged
  return { edge, pair, from, startX: pressed.clientX, rowWidth: rowWidthOf(pressed) }
}

function splitAfter(drag: Drag, clientX: number): { ours?: number; merged: number } {
  const place = dividerAt(drag.pair, drag.from + (clientX - drag.startX) / drag.rowWidth)
  return drag.edge === 'ours' ? { ours: place, merged: drag.pair - place } : { merged: place }
}

// Dragging a grip widens a pane, as fractions of the row so the split
// survives a resize of the window. The listeners go on the window: a grip is
// a few pixels wide and the drag moves the edge it sits on, so a listener on
// the grip loses the pointer.
export function useMergePaneSizes(persistence: Persistence): PaneSizes {
  const kept = keptSplit(persistence)
  const [ours, merged, isResizing] = [ref(kept.ours), ref(kept.merged), ref(false)]
  let listening = new AbortController()
  // Kept when the grip is let go, not while it moves: a drag is one decision.
  const end = (): void => {
    if (!isResizing.value) return
    isResizing.value = false
    listening.abort()
    persistence.persist(KEPT_AS, { ours: ours.value, ['result']: merged.value })
  }
  const start = (edge: Edge, pressed: Pressed): void => {
    pressed.preventDefault?.()
    const drag = dragFrom(edge, { ours: ours.value, merged: merged.value }, pressed)
    const follow = (moved: MouseEvent): void => {
      const next = splitAfter(drag, moved.clientX)
      ours.value = next.ours ?? ours.value
      merged.value = next.merged
    }
    listening.abort()
    listening = new AbortController()
    isResizing.value = true
    window.addEventListener('pointermove', follow, { signal: listening.signal })
    window.addEventListener('pointerup', end, { signal: listening.signal })
  }
  onBeforeUnmount(end)
  return { columns: computed(() => gridColumns(ours.value, merged.value)), isResizing, start }
}
