import type { Ref } from 'vue'
import { REORDER_DRAG_TYPE } from './reorderDragType'
import type { RowReorder } from './RowReorder'
import type { DragPress } from './DragPress'
import type { DropHalf } from './DropHalf'
import type { ReorderRow } from './ReorderRow'

interface DropState {
  readonly source: Ref<ReorderRow | null>
  readonly target: Ref<(ReorderRow & { half: DropHalf }) | null>
  readonly commit: (...moved: [string, number, number]) => void
}

const boundsOf = (row: unknown): { top: number; height: number } | null => {
  const measure: unknown = Reflect.get(Object(row), 'getBoundingClientRect')
  if (typeof measure !== 'function') return null
  const rect: unknown = Reflect.apply(measure, row, [])
  return {
    top: Number(Reflect.get(Object(rect), 'top')),
    height: Number(Reflect.get(Object(rect), 'height'))
  }
}

const halfUnder = (moved: DragPress): DropHalf => {
  const rect = boundsOf(moved.currentTarget)
  if (!rect) return 'above'
  return moved.clientY - rect.top < rect.height / 2 ? 'above' : 'below'
}

function dropOnto(
  ...[state, moved, { from, onto }]: [DropState, DragPress, { from: ReorderRow; onto: ReorderRow }]
): void {
  moved.preventDefault()
  const landing = onto.index + (halfUnder(moved) === 'below' ? 1 : 0)
  // Onto itself, or into the gap just below it, it has not moved.
  if (landing !== from.index && landing !== from.index + 1)
    state.commit(from.group, from.index, landing)
}

// The drag's own gestures. It is confined to the group it began in: each
// group is its own list, and that confinement is the "never above a
// favourite" rule.
export function reorderDrops(
  state: DropState
): Pick<RowReorder, 'onDragStart' | 'onDragOver' | 'onDrop' | 'onDragEnd'> {
  const clear = (): void => {
    Object.assign(state.source, { value: null })
    Object.assign(state.target, { value: null })
  }
  const ownSource = (row: ReorderRow): ReorderRow | null =>
    state.source.value?.group === row.group ? state.source.value : null
  return {
    onDragStart: (moved, row): void => {
      Object.assign(state.source, { value: row })
      moved.dataTransfer?.setData(REORDER_DRAG_TYPE, `${row.group}:${String(row.index)}`)
    },
    onDragOver: (moved, row): void => {
      if (!ownSource(row)) return
      moved.preventDefault()
      if (moved.dataTransfer) Object.assign(moved.dataTransfer, { dropEffect: 'move' })
      Object.assign(state.target, { value: { ...row, half: halfUnder(moved) } })
    },
    onDrop: (moved, row): void => {
      const from = ownSource(row)
      if (from) dropOnto(state, moved, { from, onto: row })
      clear()
    },
    onDragEnd: clear
  }
}
