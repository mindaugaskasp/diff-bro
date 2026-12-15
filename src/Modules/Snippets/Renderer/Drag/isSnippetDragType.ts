import { SNIPPET_DRAG_TYPE } from '../../Domain/Drag/snippetDragType'

// While a drag is over a pane its payload is protected: the flavours can be
// read and the text comes back empty. So the way in asks the flavours and
// nothing else.
export function isSnippetDragType(
  transfer: { readonly types?: ArrayLike<string> } | null | undefined
): boolean {
  return Array.from(transfer?.types ?? []).includes(SNIPPET_DRAG_TYPE)
}
