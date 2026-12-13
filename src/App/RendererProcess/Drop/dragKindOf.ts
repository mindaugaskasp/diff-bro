import {
  DIFF_DRAG_TYPE,
  TAB_DRAG_TYPE,
  isSnippetDragType
} from '../../../Modules/Snippets/renderer'
import type { WindowDrop } from './WindowDrop'

// Which flavour is in flight, from its types alone: the payload cannot be
// read until the drop. A diff replaces the comparison, a snippet fills one
// side.
export function dragKindOf(dragged: WindowDrop): 'files' | 'snippet' | 'diff' {
  const types = Array.from(dragged.dataTransfer?.types ?? [])
  if (types.includes(DIFF_DRAG_TYPE)) return 'diff'
  if (isSnippetDragType(dragged.dataTransfer) || types.includes(TAB_DRAG_TYPE)) return 'snippet'
  return 'files'
}
