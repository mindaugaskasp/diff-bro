import { dragIdsFrom } from '../../Domain/Drag/dragIdsFrom'
import { isSecret } from '../../Domain/Secret/isSecret'
import { setRowDragPayload } from '../../Domain/Drag/setRowDragPayload'
import { SNIPPET_DRAG_TYPE } from '../../Domain/Drag/snippetDragType'
import { isSnippetDragType } from './isSnippetDragType'
import type { DragSource } from '../../Domain/Drag/DragSource'
import type { DragTarget } from '../../Domain/Drag/DragTarget'

interface Dragging {
  readonly ['dataTransfer']?: DragTarget | null
  readonly preventDefault?: () => void
}

interface Dragged {
  readonly id?: string
  readonly ['secret']?: unknown
}

export interface SnippetDrag {
  readonly startDrag: (dragging: Dragging, entry: Dragged) => void
  readonly snippetIdsIn: typeof dragIdsFrom
  readonly isSnippetDragType: typeof isSnippetDragType
  readonly isSnippetDrag: (transfer: DragSource | null | undefined) => boolean
}

// Dragging a snippet into the diff pane: what goes on the drag, an id and
// never the text, and what is accepted off one.
export function useSnippetDrag(): SnippetDrag {
  return {
    // A masked snippet exists so its text is not on screen, and a diff pane
    // is the largest screen there is. The id alone travels: a drop target
    // this app does not own can read the payload.
    startDrag: (dragging, entry): void => {
      if (isSecret(entry)) dragging.preventDefault?.()
      else setRowDragPayload(dragging.dataTransfer, SNIPPET_DRAG_TYPE, [entry.id ?? ''])
    },
    snippetIdsIn: dragIdsFrom,
    isSnippetDragType,
    isSnippetDrag: (transfer) => dragIdsFrom(transfer).length > 0
  }
}
