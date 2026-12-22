import type { DragPress } from './DragPress'
import type { DropHalf } from './DropHalf'
import type { ReorderRow } from './ReorderRow'
import type { RowHandlers } from './RowHandlers'

// What a row needs to take part, and what it does outside a list that
// reorders: nothing.
export interface RowReorderPart {
  onDragStart: (moved: DragPress, row: ReorderRow) => void
  handlersFor: (group: string, index: number) => RowHandlers
  classFor: (group: string, index: number) => string
  markerFor: (group: string, index: number) => DropHalf | ''
  // Alt+Up and Alt+Down on a focused row.
  onRowKey: (pressed: KeyboardEvent, row: ReorderRow) => void
}
