import type { ComputedRef } from 'vue'

export interface ReorderRow {
  readonly group: string
  readonly index: number
}

export type DropHalf = 'above' | 'below'

// What a drag of a row reads off its event.
export interface DragPress {
  readonly ['dataTransfer']?: {
    readonly ['setData']: (format: string, text: string) => void
    dropEffect: string
  } | null
  readonly clientY: number
  readonly currentTarget?: unknown
  preventDefault: () => void
}

type RowHandler = (moved: DragPress) => void

interface RowHandlers {
  readonly dragover?: RowHandler
  readonly drop?: RowHandler
  readonly dragend?: () => void
}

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

export interface RowReorder extends RowReorderPart {
  onDragOver: (moved: DragPress, row: ReorderRow) => void
  onDrop: (moved: DragPress, row: ReorderRow) => void
  onDragEnd: () => void
  readonly isReordering: ComputedRef<boolean>
}
