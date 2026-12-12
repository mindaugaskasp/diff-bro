import { SAMPLE_DRAG_TYPE } from './sampleDragType'

// Known by its flavour alone, as dragenter sees it.
export function isSampleDrag(
  transfer: { readonly types?: ArrayLike<string> } | null | undefined
): boolean {
  return Array.from(transfer?.types ?? []).includes(SAMPLE_DRAG_TYPE)
}
