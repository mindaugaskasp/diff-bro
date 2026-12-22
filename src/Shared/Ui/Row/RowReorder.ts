import type { ComputedRef } from 'vue'
import type { ReorderRow } from './ReorderRow'
import type { RowReorderPart } from './RowReorderPart'
import type { DragPress } from './DragPress'

export interface RowReorder extends RowReorderPart {
  onDragOver: (moved: DragPress, row: ReorderRow) => void
  onDrop: (moved: DragPress, row: ReorderRow) => void
  onDragEnd: () => void
  readonly isReordering: ComputedRef<boolean>
}
