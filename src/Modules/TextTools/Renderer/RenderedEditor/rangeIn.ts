// The selection's range, when it starts inside the root.
export function rangeIn(root: Element): Range | null {
  const selection = root.ownerDocument.defaultView?.getSelection() ?? null
  if (!selection || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  return root.contains(range.startContainer) ? range : null
}
